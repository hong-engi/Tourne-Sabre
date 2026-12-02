- spec-14 (batch 27): when comboCrossNeedle lands, add UPGRADES chain comboCrossNeedle → crossNeedleBurst (batch 24 s078).
- meteorSword tag (meteorSlam / fallingSlamBlades / needleDownpour zones) is registered in effectArt.js but no draw path in skillZoneFx.js uses it; wire 31-meteor-sword-fall art into the meteorSlam zone draw.
- satelliteThrow flight zone draws the default circle; draw sabre.png along the flight path (skillZoneFx).

- energyDrink orb (batch 28) sets `vending:true`; in the user's checkout mapdraw maps `orb.vending` to the vending machine sprite, so the can would show as a vending machine. Draw it with 213-energy-drink-can once that exists (flag `energy`).
- ringMiniGame ring shares giantPad's yellow; consider a tint.
