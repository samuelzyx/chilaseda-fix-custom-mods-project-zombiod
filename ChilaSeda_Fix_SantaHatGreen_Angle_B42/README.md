# Santa Hat Green Angle for RE3 Jill

This Build 42 patch adjusts the vanilla green and red Santa hats only while a player wearing `Base.RE3_Jill` renders them.

The Java render hook checks the worn item (`Base.Hat_SantaHatGreen` or `Base.Hat_SantaHat`) and the player's outfit item (`Base.RE3_Jill`). It then pitches that hat instance by 28 degrees and lowers it by 0.025 model units. Other characters wearing either hat and dropped/world models retain their normal transforms. The local hat models keep the vanilla frame transform, mesh, and texture; the clothing XMLs keep their GUIDs and `Bip01_Head` attachment.

The patch requires ZombieBuddy and loads after it. A bounded trace reports `[ChilaSeda_SantaHatJillRender] result=adjusted` when the Jill-only transform runs. Visual confirmation in front, side, and rear views is still required. Disable this local mod and restart the game to remove the adjustment.
