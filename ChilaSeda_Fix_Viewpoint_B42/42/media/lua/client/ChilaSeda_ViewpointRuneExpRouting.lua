ChilaSedaViewpointRuneExpRouting = ChilaSedaViewpointRuneExpRouting or {}

function ChilaSedaViewpointRuneExpRouting.shouldSuppressOriginalDrop(customNoticeShown, customHaloEnabled)
    return customHaloEnabled == true and customNoticeShown == true
end
