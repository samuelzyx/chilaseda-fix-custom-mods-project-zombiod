import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const UNSUPPORTED_BONE = /^(Bip01_Root|Bip01_.*Nub(?:_end)?|Bip01_Prop[12]_end)$/;
const EXPECTED_UNSUPPORTED_BONES = 23;

function readFbx(buffer) {
  const version = buffer.readUInt32LE(23);
  const wide = version >= 7500;
  const wordSize = wide ? 8 : 4;
  const nullRecordSize = wide ? 25 : 13;

  function readProperty(offset) {
    const type = String.fromCharCode(buffer[offset]);
    let end = offset + 1;
    let value = null;

    if (type === "Y") {
      end += 2;
    } else if (type === "C") {
      end += 1;
    } else if (type === "I") {
      value = buffer.readInt32LE(end);
      end += 4;
    } else if (type === "F") {
      end += 4;
    } else if (type === "D") {
      end += 8;
    } else if (type === "L") {
      value = String(buffer.readBigInt64LE(end));
      end += 8;
    } else if (type === "S" || type === "R") {
      const length = buffer.readUInt32LE(end);
      end += 4;
      if (type === "S") {
        value = buffer.toString("utf8", end, end + length).split("\0")[0];
      }
      end += length;
    } else if ("fdlibc".includes(type)) {
      value = { arrayCount: buffer.readUInt32LE(end) };
      end += 12 + buffer.readUInt32LE(end + 8);
    } else {
      throw new Error(`Unsupported FBX property type ${type}`);
    }

    return { end, raw: Buffer.from(buffer.subarray(offset, end)), type, value };
  }

  function readNode(offset) {
    const start = offset;
    const end = Number(wide ? buffer.readBigUInt64LE(offset) : buffer.readUInt32LE(offset));
    const propertyCount = Number(
      wide ? buffer.readBigUInt64LE(offset + wordSize) : buffer.readUInt32LE(offset + wordSize),
    );
    const propertyListLength = Number(
      wide ? buffer.readBigUInt64LE(offset + 2 * wordSize) : buffer.readUInt32LE(offset + 2 * wordSize),
    );

    offset += 3 * wordSize;
    const nameLength = buffer[offset++];
    const name = buffer.toString("utf8", offset, offset + nameLength);
    offset += nameLength;

    const properties = [];
    for (let index = 0; index < propertyCount; index += 1) {
      const property = readProperty(offset);
      properties.push(property);
      offset = property.end;
    }

    if (offset - start - (3 * wordSize + 1 + nameLength) !== propertyListLength) {
      throw new Error(`FBX property length mismatch in ${name}`);
    }

    const children = [];
    let hasNullRecord = false;
    while (offset < end) {
      if (
        buffer.readUInt32LE(offset) === 0
        && buffer.subarray(offset, offset + nullRecordSize).every((byte) => byte === 0)
      ) {
        hasNullRecord = true;
        offset += nullRecordSize;
        break;
      }

      const child = readNode(offset);
      children.push(child.node);
      offset = child.end;
    }

    if (offset !== end) {
      throw new Error(`FBX node end mismatch in ${name}: ${offset} != ${end}`);
    }

    return {
      node: { name, properties, children, hasNullRecord },
      end: offset,
    };
  }

  let offset = 27;
  const nodes = [];
  while (offset < buffer.length - 160) {
    const end = Number(wide ? buffer.readBigUInt64LE(offset) : buffer.readUInt32LE(offset));
    if (end === 0) break;
    const result = readNode(offset);
    nodes.push(result.node);
    offset = result.end;
  }

  return {
    version,
    wide,
    header: Buffer.from(buffer.subarray(0, 27)),
    nodes,
    footer: Buffer.from(buffer.subarray(offset)),
  };
}

function writeFbx(tree) {
  if (tree.wide) {
    throw new Error("64-bit FBX node records are not supported by this patch");
  }

  const nullRecordSize = 13;

  function writeNode(node, start) {
    const name = Buffer.from(node.name, "utf8");
    const properties = Buffer.concat(node.properties.map((property) => property.raw));
    const header = Buffer.alloc(13 + name.length);
    header.writeUInt32LE(0, 0);
    header.writeUInt32LE(node.properties.length, 4);
    header.writeUInt32LE(properties.length, 8);
    header[12] = name.length;
    name.copy(header, 13);

    const chunks = [header, properties];
    let end = start + header.length + properties.length;
    for (const child of node.children) {
      const encodedChild = writeNode(child, end);
      chunks.push(encodedChild);
      end += encodedChild.length;
    }

    if (node.hasNullRecord) {
      chunks.push(Buffer.alloc(nullRecordSize));
      end += nullRecordSize;
    }

    header.writeUInt32LE(end, 0);
    return Buffer.concat(chunks);
  }

  const chunks = [tree.header];
  let offset = 27;
  for (const node of tree.nodes) {
    const encodedNode = writeNode(node, offset);
    chunks.push(encodedNode);
    offset += encodedNode.length;
  }
  chunks.push(tree.footer);
  return Buffer.concat(chunks);
}

function setInt32(node, value) {
  if (node.properties.length !== 1 || node.properties[0].type !== "I") {
    throw new Error(`Expected one integer property in ${node.name}`);
  }

  const raw = Buffer.alloc(5);
  raw[0] = "I".charCodeAt(0);
  raw.writeInt32LE(value, 1);
  node.properties[0] = { ...node.properties[0], raw, value };
}

export function sanitizeFbx(buffer) {
  const tree = readFbx(buffer);
  if (tree.wide) {
    throw new Error("Expected a 32-bit FBX file (version below 7500)");
  }

  const objects = tree.nodes.find((node) => node.name === "Objects");
  const connections = tree.nodes.find((node) => node.name === "Connections");
  const definitions = tree.nodes.find((node) => node.name === "Definitions");
  if (!objects || !connections || !definitions) {
    throw new Error("FBX is missing Objects, Connections, or Definitions");
  }

  const models = objects.children.filter((node) => node.name === "Model");
  const unsupportedModels = models.filter((node) => UNSUPPORTED_BONE.test(node.properties[1]?.value ?? ""));
  if (unsupportedModels.length !== EXPECTED_UNSUPPORTED_BONES) {
    throw new Error(`Expected ${EXPECTED_UNSUPPORTED_BONES} unsupported bones, found ${unsupportedModels.length}`);
  }

  const unsupportedIds = new Set(unsupportedModels.map((node) => node.properties[0].value));
  const links = connections.children.filter((node) => node.name === "C");
  const curveNodeIds = new Set(
    links
      .filter((node) => (
        node.properties[0]?.value === "OP"
        && unsupportedIds.has(node.properties[2]?.value)
        && /^Lcl (Translation|Rotation|Scaling)$/.test(node.properties[3]?.value ?? "")
      ))
      .map((node) => node.properties[1].value),
  );
  if (curveNodeIds.size !== EXPECTED_UNSUPPORTED_BONES * 3) {
    throw new Error(`Expected ${EXPECTED_UNSUPPORTED_BONES * 3} unsupported curve nodes, found ${curveNodeIds.size}`);
  }

  const curveIds = new Set(
    links
      .filter((node) => node.properties[0]?.value === "OP" && curveNodeIds.has(node.properties[2]?.value))
      .map((node) => node.properties[1].value),
  );
  if (curveIds.size !== EXPECTED_UNSUPPORTED_BONES * 9) {
    throw new Error(`Expected ${EXPECTED_UNSUPPORTED_BONES * 9} unsupported curves, found ${curveIds.size}`);
  }

  const removedIds = new Set([...curveNodeIds, ...curveIds, ...unsupportedIds]);
  objects.children = objects.children.filter((node) => !removedIds.has(node.properties[0]?.value));
  connections.children = connections.children.filter((node) => (
    node.name !== "C"
    || (!removedIds.has(node.properties[1]?.value) && !removedIds.has(node.properties[2]?.value))
  ));

  const countNode = definitions.children.find((node) => node.name === "Count");
  if (!countNode || countNode.properties[0]?.value !== 892) {
    throw new Error("Unexpected FBX definition count; refusing to rewrite this asset");
  }
  setInt32(countNode, countNode.properties[0].value - removedIds.size);

  for (const objectType of definitions.children.filter((node) => node.name === "ObjectType")) {
    const typeName = objectType.properties[0]?.value;
    if (typeName !== "Model" && typeName !== "AnimationCurveNode" && typeName !== "AnimationCurve") continue;
    const typeCount = objectType.children.find((node) => node.name === "Count");
    if (!typeCount) throw new Error(`Missing definition count for ${typeName}`);
    setInt32(typeCount, objects.children.filter((node) => node.name === typeName).length);
  }

  const output = writeFbx(tree);
  const check = readFbx(output);
  const checkObjects = check.nodes.find((node) => node.name === "Objects");
  const checkConnections = check.nodes.find((node) => node.name === "Connections");
  const remainingBadTracks = checkConnections.children.filter((node) => (
    node.name === "C"
    && node.properties[0]?.value === "OP"
    && unsupportedIds.has(node.properties[2]?.value)
    && /^Lcl (Translation|Rotation|Scaling)$/.test(node.properties[3]?.value ?? "")
  ));
  if (remainingBadTracks.length !== 0) throw new Error("Unsupported bone animation tracks remain");
  const remainingUnsupportedModels = checkObjects.children.filter((node) => (
    node.name === "Model" && UNSUPPORTED_BONE.test(node.properties[1]?.value ?? "")
  ));
  if (remainingUnsupportedModels.length !== 0) throw new Error("Unsupported helper-bone models remain");
  if (checkObjects.children.filter((node) => node.name === "Model").length !== models.length - unsupportedModels.length) {
    throw new Error("Unexpected model skeleton size after removing unsupported helper bones");
  }
  if (checkConnections.children.some((node) => (
    node.name === "C"
    && (unsupportedIds.has(node.properties[1]?.value) || unsupportedIds.has(node.properties[2]?.value))
  ))) {
    throw new Error("Connections to removed helper-bone models remain");
  }

  return {
    buffer: output,
    unsupportedBones: unsupportedModels.length,
    removedModels: unsupportedModels.length,
    removedCurveNodes: curveNodeIds.size,
    removedCurves: curveIds.size,
    preservedModels: models.length - unsupportedModels.length,
  };
}

export function parseFbx(buffer) {
  return readFbx(buffer);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length < 2 || args.length % 2 !== 0) {
    throw new Error("Usage: node sanitize-waymorecars-fbx.mjs <source.fbx> <output.fbx> [<source> <output> ...]");
  }

  for (let index = 0; index < args.length; index += 2) {
    const [source, destination] = args.slice(index, index + 2);
    const result = sanitizeFbx(fs.readFileSync(source));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, result.buffer);
    console.log(
      `[WayMoreCarsSkeletonFix] ${path.basename(destination)}: removed ${result.removedModels} unsupported models, ${result.removedCurveNodes} curve nodes, and ${result.removedCurves} curves; preserved ${result.preservedModels} models`,
    );
  }
}
