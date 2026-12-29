# 3D asset credits

- **People** (`assets/people/`) and most of the **motion capture** (`assets/anims/motion.bin`): Microsoft Rocketbox Avatar Library, © Microsoft, MIT License — https://github.com/microsoft/Microsoft-Rocketbox (converted to glTF, textures resized to WebP, roughness and colour masks made from its textures with `source/tools/people/`, flag patches on the army uniforms covered). The wanted-poster portraits (`assets/mugs/`) are renders of the same avatars.
- **More movements** in `assets/anims/motion.bin` (built by `source/tools/motion/build.mjs`): Quaternius, Universal Animation Library 1 and 2 (Standard), CC0 — https://quaternius.com
- **Getting up from the front**: the data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Carnegie Mellon University Graphics Lab Motion Capture Database, free for all uses — http://mocap.cs.cmu.edu (BVH conversion by Bruce Hahne)
- **Weapons** (`assets/weapons/`) and **street props** (`assets/props/`): Poly Haven (https://polyhaven.com), CC0 — service_pistol, bolt_action_rifle_7_62, baseball_bat, machete, wooden_axe, antique_katana_01, fire_hydrant, painted_wooden_bench, utility_box_01/02, planter_box_01, Barrel_01, cardboard_box_01, korean_fire_extinguisher_01 (simplified, meshopt-compressed).
- **More guns** (`assets/weapons/`, built by `source/tools/guns/`; scaled, cut into moving parts, textures shrunk to WebP and partly converted), from OpenGameArt:
  - CC0: `rifle` M4A1 Assault Rifle, posted by nisu (3dmodelscc0.com) — https://opengameart.org/content/m4a1-assault-rifle; `ak` AKM and `revolver` Detective Special Revolver by LonesomeDucky — https://opengameart.org/content/akm, https://opengameart.org/content/detective-special-revolver; `heavy` Desert Eagle by SirDraco65 — https://opengameart.org/content/desert-eagle-0; `dbshotgun` Double Barrel Shotgun by Jean PFP — https://opengameart.org/content/double-barrel-shotgun; `rocket` Low poly RPG7 by Lucian Pavel — https://opengameart.org/content/low-poly-rpg7; `autoshotgun` Semi-Auto Shotgun with Magazine by crookedmouth — https://opengameart.org/content/semi-auto-shotgun-with-magazine
  - CC-BY 4.0: `mp` Submachine Gun (Scorpion-inspired) by Kutejnikov — https://opengameart.org/content/submachine-gun-scorpion-inspired
  - CC-BY-SA 4.0, and so are these changed files (https://creativecommons.org/licenses/by-sa/4.0/), all by KometFox: `smg` SMG 12B4 — https://opengameart.org/content/smg-12b4; `lmg` MG M-250 — https://opengameart.org/content/mg-m-250-light-machine-gun (telescope taken off); `shotgun` Mountaingun 600 — https://opengameart.org/content/mountaingun-600 (calmer wood); `dmr` Danish Light Automatic Rifle Model 54 — https://opengameart.org/content/danish-light-automatic-rifle-model-54-underbarrel-grenade-launcher (grenade launcher taken off)
- **Concept hypercar body + alloy wheels** (`assets/cars/`): "Car Concept" by Eric Chadwick / Darmstadt Graphics Group GmbH, CC-BY 4.0, via the Khronos glTF Sample Assets (https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept). Khronos logos and licence plate removed, mesh simplified.
- **Hypercars** (`assets/cars/` zudlic, imag, afsona, elec, built by `source/tools/cars/hyper.mjs`), all CC-BY 4.0 from Sketchfab, via Objaverse: "Supercar Zudlic" (https://sketchfab.com/3d-models/supercar-zudlic-e6866554d6c44aa2a1bead5cccfda1ed), "Supercar like Lamborghini" (https://sketchfab.com/3d-models/supercar-like-lamborghini-12400246807548a2b678a44e429af010) and "Afsona - Modern Electric Vehicle - Hyper Car" (https://sketchfab.com/3d-models/afsona-modern-electric-vehicle-hyper-car-9fa46080fb204b3ba0c4de40255c57e1) by gbarzu (https://sketchfab.com/gbarzu); "Electric hypercar exterior design" (https://sketchfab.com/3d-models/electric-hypercar-exterior-design-3201809631a64f31a6166e548fccf6f2) by MZdesignart. Changed: logos and number plates removed, simplified, recoloured, scaled, cabins lined; the cabin of Afsona is reused in the other three, and the track car wears the wheels of "Supercar like Lamborghini".
- **Electric roadster 삼족오** (`assets/cars/` samjok, built by `source/tools/cars/hyper.mjs`): "Tesla Roadster 2020" by metarex.4d, CC-BY 4.0, from Sketchfab, via Objaverse — https://sketchfab.com/3d-models/tesla-roadster-2020-1fbf29e297bd4a17ac39a00a378441d8. Changed: badges, lettering and hub-cap signs removed, mesh simplified, tyres rebuilt, new colours. Not connected with or endorsed by the maker of the real car.
- **Military aircraft** (`assets/air/`, built by `source/tools/air`): F-22 (https://sketchfab.com/3d-models/f22-01b4128f65094d899e10c659e60f0858), AH-64 (https://sketchfab.com/3d-models/ah64-3bc9b90cc97a40a6bfc13237329ce51b), B-2 (https://sketchfab.com/3d-models/b2-a9be2ca923aa44809194613209810d06), A-10 (https://sketchfab.com/3d-models/a10-8fec9884fe07476bbcaa34d9521726c4), B-52 (https://sketchfab.com/3d-models/b52-3ca2f507a0a749799e16a4eee12e456c) and B-1 (https://sketchfab.com/3d-models/b1-59371234237e496da0f67cfcdc3acb20), all by manilov.ap, CC-BY 4.0, from Sketchfab via Objaverse. Changed: badges and lettering painted over, simplified, recoloured, scaled, wheels, doors and rotors made movable; the B-52 and the B-1 stand on the wheels of the B-2. FA-50 and KF-21 are drawn by `source/tools/air/korean.mjs` for this game and stand on the wheels of the F-22 above.
- **Cars** (`assets/cars/` hatch, sedan, pickup, patrol, rally, sport, luxury, offroad, suv, van): openx-assets by Dogan Ulus, MPL-2.0 AND CC-BY-4.0 — https://github.com/vevalabs/openx-assets — based on these CC-BY 4.0 models from Sketchfab: Mini Countryman and Hyundai Tucson by razor24, Toyota Corolla by Armored Wave (armoredwave), Mazda Titan by kekomag, Volvo V60 by myedsu, Hyundai Ioniq 5 by andikapratamaw, Mercedes SL65 and GMC Hummer by Ajay Gawde (aagawde), Tesla Model 3 by wintrez, Mercedes Sprinter by Max (Max-7215). Changed: maker badges and number plates removed, simplified to three detail levels, recoloured, ambient occlusion baked in. Built with `source/tools/cars/`.
- **Ten more cars** (`assets/cars/` minivan, retro, outdoor, citySuv, coupeSuv, bigSuv, roadster, zcoupe, legend, gwagon): openx-assets by Dogan Ulus, MPL-2.0 AND CC-BY-4.0 — https://github.com/vevalabs/openx-assets — based on these CC-BY 4.0 models from Sketchfab: Mitsubishi Delica by kekomag, Honda Prelude, Nissan 350Z and Nissan Skyline GT-R by Blue3D (Blueberry12), Dacia Duster, Audi Q7 and Audi TT Roadster by razor24, Volvo EX30 by Mehdi Lagzouli (LagzDesign), BMW X4 by mk2design, Mercedes-Benz G-Class by Lexyc16. Changed: maker badges, lettering and number plates removed, roofs and pillars lined on the inside, the dashboard and steering wheel of the roadster reused in others, simplified to three detail levels, recoloured, ambient occlusion baked in. Built with `source/tools/cars/`. Not connected with or endorsed by the makers of the real cars.
- **칼새, 윤슬, 해태, 솔개, 미르, 현무, 불가사리** (`assets/cars/` kalsae, yunseul, haetae, solgae, mir, hyeonmu, bulgasari) and their engine sounds (`assets/sound/supers.mp3`): our own designs, made for this game from code alone (`source/tools/cars/super/`, `source/tools/sound/engines.py`). Not based on any real car.
- **Motorcycles** (`assets/cars/` street, superbike, cruiser, scooter): CARLA Simulator content, © Computer Vision Center (CVC) at the Universitat Autònoma de Barcelona, CC-BY 4.0 — https://bitbucket.org/carla-simulator/carla-content. Changed: brand names and number plates removed, tyres rebuilt, simplified to three detail levels, textures packed into one atlas per bike. Built with `source/tools/cars/bikes.py` and `bikes.mjs`.
- **Ambulance and fire engine** (`assets/cars/` ambulance, firetruck): CARLA Simulator content, © Computer Vision Center (CVC) at the Universitat Autònoma de Barcelona, CC-BY 4.0 — https://bitbucket.org/carla-simulator/carla-content. Changed: lettering, maker badges and number plates removed, Korean 119 livery added, simplified to three detail levels (`source/tools/cars/trucks.py`, `trucks.mjs`). Lettering on the vehicles and uniforms: Black Han Sans, © The Black Han Sans Project Authors, SIL Open Font License 1.1.
- **City bus** (`assets/cars/` bus, built by `source/tools/cars/bus.mjs`): "Transit Bus | Two Service Doors (variant)" by kurtismedia, CC-BY 4.0, from Sketchfab, via Objaverse — https://sketchfab.com/3d-models/transit-bus-two-service-doors-variant-80ccd0ba61af4c0cbc862db81b85a3e1. Changed: mirrored, simplified to three levels of detail, recoloured, small parts left out, roof units added.
- **Ground and wall textures** (`assets/tex/`): Poly Haven, CC0 — asphalt_02, concrete_pavement, coast_sand_01, painted_plaster_wall, clay_roof_tiles_02, asphalt_04, red_brick, exterior_wall_cladding_02, concrete_wall_008, corrugated_iron_02, pavement_03. `stone` and `tile` are drawn by `source/tools/textures/build.py`.
- **Furniture and things indoors** (`assets/room/`, built by `source/tools/furniture/build.mjs`): Poly Haven (https://polyhaven.com), CC0 — ArmChair_01, BarberShopChair_01, Chandelier_03, Drill_01, SchoolChair_01, SchoolDesk_01, Sofa_01, bananas, carrot_cake, ceramic_vase_01, ceramic_vase_02, chemistry_set, coffee_table_round_01, croissant, dartboard, desk_lamp_arm_01, dining_chair_02, drawer_cabinet, drill_press_01, food_apple_01, hanging_industrial_lamp, horse_statue_01, industrial_pipe_lamp, lemon, marble_bust_01, metal_office_desk, metal_stool_01, metal_tool_chest, mid_century_lounge_chair, modern_arm_chair_01, modern_ceiling_lamp_01, modern_coffee_table_01, modern_wooden_cabinet, old_military_crate, ornate_mirror_01, pachira_aquatica_01, pot_enamel_01, potted_plant_01, potted_plant_04, security_camera_01, side_table_01, sofa_02, standing_chalkboard_01, steel_frame_shelves_03, strawberry_chocolate_cake, throw_pillows_01, tool_cart, vintage_cabinet_01, vintage_microscope, vintage_suitcase, wall_clock, wine_bottles_01, wooden_bowl_01, wooden_crate_01, wooden_crate_02, wooden_cutting_board, wooden_table_02. Simplified and compressed.
- **Indoor surfaces and framed photographs** (`assets/tex/in_*`, built by `source/tools/furniture/textures.py`): Poly Haven, CC0 — wood_floor, herringbone_parquet, concrete_floor_worn_02, curly_teddy_natural, oak_veneer_01, rough_linen, white_stucco; photographs cut from the panoramas drakensberg_solitary_mountain, bell_park_pier, chinese_garden, blaubeuren_night, autumn_park, champagne_castle_1, between_bridges, dusseldorf_bridge.
- **Explosion film** (`assets/fx/`): simulated for this game by `source/tools/bake-fireball.py`.
- **meshoptimizer** (mesh simplifier, bundled in `index.html`): Arseny Kapoulkine, MIT License — https://github.com/zeux/meshoptimizer.

# Sound credits (`assets/sound/`)

Everything was trimmed, levelled and converted to MP3; some effects are layered or repitched. Licences: [CC0](https://creativecommons.org/publicdomain/zero/1.0/), [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/), [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| File | Work and author | Licence | Source |
|---|---|---|---|
| guns.mp3 — every gunshot | The Free Firearm Sound Library, Ben Jaszczak et al. | CC0 | https://opengameart.org/content/the-free-firearm-sound-library |
| guns.mp3 — reload, pump | Gun reload sounds, SpringySpringo | CC0 | https://opengameart.org/content/gun-reload-sounds |
| guns.mp3 — silencer | Hollywood-style pistol silencer, bart | CC0 | https://opengameart.org/content/hollywood-style-pistol-silencer-sound-effect |
| hits.mp3 — punches | 37 hits/punches, Independent.nu | CC0 | https://opengameart.org/content/37-hitspunches |
| hits.mp3 — glass, metal, stone, wood, crash layers | 75 breaking / falling / hit sfx, rubberduck | CC0 | https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx |
| hits.mp3 — glass | Glass Break, Till Behrend | CC0 | https://opengameart.org/content/glass-break |
| hits.mp3 — crash layers | Metal Impact Sounds, BMacZero | CC0 | https://opengameart.org/content/metal-impact-sounds |
| hits.mp3 — crash layer | Crash Collision, qubodup | CC0 | https://opengameart.org/content/crash-collision |
| blast.mp3 — low layer | 2 High Quality Explosions, Michel Baradari | CC-BY 3.0 | https://opengameart.org/content/2-high-quality-explosions |
| steps.mp3 — gravel, water | Footsteps on different surfaces, congusbongus; from recordings by swuing, EminYILDIRIM (CC-BY 3.0) and Ali_6868 (CC0) on freesound.org | CC-BY 3.0 | https://opengameart.org/content/footsteps-on-different-surfaces |
| car.mp3 — engine | Car Engine Loop, qubodup | CC-BY 3.0 | https://opengameart.org/content/car-engine-loop-96khz-4s |
| car.mp3 — tyres | Car tire squeal skid loop, audible-edge (Tom Haigh) | CC-BY 3.0 | https://opengameart.org/content/car-tire-squeal-skid-loop |
| car.mp3 — engine start | Car engine start 01, looneybits | CC0 | https://opengameart.org/content/car-engine-start-01 |
| car.mp3 — doors | Car Sound Effects Pack, GGBotNet | CC0 | https://opengameart.org/content/car-sound-effects-pack-low-quality |
| car.mp3 — gear lever | Some sounds, Ziph | CC0 | https://opengameart.org/content/some-sounds-0 |
| car.mp3 — helicopter | Helicopter SFX, WuxiaScrub | CC0 | https://opengameart.org/content/helicopter-sfx |
| micro.mp3 — bicycle bell | Rotating Bicycle Bell, AntumDeluge | CC0 | https://freesound.org/s/188032/ |
| micro.mp3 — bicycle wheel | bike-wheel-free-looped, yurkobb | CC0 | https://freesound.org/s/274481/ |
| micro.mp3 — e-scooter motor | Electric Scooter Loop, pkri | CC0 | https://freesound.org/s/587511/ |
| human.mp3 — pain and death cries | 11 male human pain/death sounds, Michel Baradari | CC-BY 3.0 | https://opengameart.org/content/11-male-human-paindeath-sounds |
| human.mp3 — pain | 15 vocal male strain/hurt/pain/jump sounds, qubodup | CC0 | https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds |
| human.mp3 — death | grunts of male death and pain, thebardofblasphemy | CC0 | https://opengameart.org/content/grunts-male-death-and-pain |
| human.mp3 — male screams | Aargh!, congusbongus; recorded by JohnsonBrandEditing (CC0) | CC-BY 3.0 | https://opengameart.org/content/aargh-male-screams |
| human.mp3 — female screams | Female screams, congusbongus; recorded by tcrocker68, pushkin and Archeos (CC0) | CC-BY 3.0 | https://opengameart.org/content/female-screams |
| human.mp3 — female scream | Girly Scream, performed by Mariel Carmona Varo, edited by Ferk | CC0 | https://opengameart.org/content/girly-scream |
| city.mp3 | High traffic road sounds, IgnasD | CC0 | https://opengameart.org/content/high-traffic-road-sounds |
| rain.mp3 | Rain (loopable), Ylmir | CC0 | https://opengameart.org/content/rain-loopable |
| crowd.mp3 | Made from this game's own voice packs (v-*.mp3), backwards and overlapping, with `source/tools/sound/crowd.py` | synthetic speech, see below | — |
| sea.mp3 | Beach Ocean Waves, jasinski | CC0 | https://opengameart.org/content/beach-ocean-waves |
| thunder.mp3 | "Thunder, Very Close, Rain, 01.wav" by InspectorJ (www.jshaw.co.uk) | CC-BY 3.0 | https://opengameart.org/content/thunder-very-close-rain-01 |
| r-cruiser.mp3 | Midnight Cruiser, Zane Little Music | CC0 | https://opengameart.org/content/midnight-cruiser |
| r-drive.mp3 | Drive, Zane Little Music | CC0 | https://opengameart.org/content/drive-0 |
| r-wednesday.mp3 | Wednesday Night, Zane Little Music | CC0 | https://opengameart.org/content/wednesday-night-funk-fusion |
| r-sweet70s.mp3 | (Funky) Sweet 70s, Clement Panchout (http://www.clementpanchout.com/) | CC-BY 4.0 | https://opengameart.org/content/funky-sweet-70s |
| r-prowler.mp3 | Night Prowler, Section 31 -Tech | CC0 | https://opengameart.org/content/night-prowler |
| r-nightclub.mp3 | Sewer Nightclub, Section 31 -Tech | CC0 | https://opengameart.org/content/sewer-nightclub |
| r-rush.mp3 | The Rush, tebruno99 | CC0 | https://opengameart.org/content/the-rush |
| r-shopping.mp3, r-walk.mp3, r-upallnight.mp3 | Let's Go Shopping, A Short Walk With You, Up All Night; music by Purrple Cat (https://purrplecat.itch.io) | CC-BY 4.0 | https://opengameart.org/content/purrple-cat-up-all-night-lofi-album |
| r-coffee.mp3 | Coffee Black, GrimFrenzy | CC-BY 3.0 | https://opengameart.org/content/coffee-black |
| r-jazzy36.mp3 | Jazzy Vibes #36, music by Tri-Tachyon - https://soundcloud.com/tri-tachyon/albums | CC-BY 4.0 | https://opengameart.org/content/jazzy-vibes-36-loop-smooth-jazz |
| r-bladehand.mp3, r-nightmurder.mp3 | Bladehand, Night Murder, Alexandr Zhelanov (https://soundcloud.com/alexandr-zhelanov) | CC-BY 3.0 | https://opengameart.org/content/post-punk-style-more-music-inside |
| r-hiphop.mp3 | New Hip Hop Beat, vandalorum | CC-BY 4.0 | https://opengameart.org/content/hiphop-old-school-chill-themes |
| siren.mp3 | Whelen Wail, Jefflix | CC0 | https://freesound.org/people/Jefflix/sounds/157867/ |
| car.mp3 — horn | Car Horn Honk, DeVern | CC0 | https://freesound.org/people/DeVern/sounds/349922/ |
| human.mp3 — swearing | Male 'Fuck you' - Angry, Kodack | CC0 | https://freesound.org/people/Kodack/sounds/256635/ |
| human.mp3 — swearing | Male screaming "Fuck you!", jorickhoofd | CC-BY 4.0 | https://freesound.org/people/jorickhoofd/sounds/185634/ |
| human.mp3 — swearing | fuck you man fuck you; man stop the fucking bullshit; can you fucking stop it, riippumattog | CC0 | https://freesound.org/people/riippumattog/ |
| human.mp3 — swearing | "Fuck You" – Quick High Pitched Male; "Oh...fuck you!" - Sarcastic Male; "Wow, asshole" - Annoyed Male, Iceofdoom | CC-BY 4.0 | https://freesound.org/people/Iceofdoom/ |
| human.mp3 — swearing | vulgar 4 go fuck yrself, cognito perceptu | CC0 | https://freesound.org/people/cognito%20perceptu/sounds/155107/ |
| human.mp3 — women's pain | Girl Taking Damage; girl damage, mvVoiceActing | CC0 | https://freesound.org/s/218190/ https://freesound.org/s/855460/ |
| human.mp3 — women's death | Female Hurt Grunts Groans, Nocturnal_Vanguard (AuraVoice) | CC0 | https://opengameart.org/content/female-hurt-grunts-groans |
| human.mp3 — women's death | WIT8 - pain, made by Phantastonia, actress A. Begau (cut and levelled) | CC-BY 4.0 | https://freesound.org/people/phantastonia/sounds/615023/ |
| human.mp3 — women's death | HeroineDiesGameOver, Soundjougi | CC0 | https://freesound.org/s/826718/ |
| air.mp3 — jet | Jet Plane Wind Noise Loop of a KC-135 Stratotanker 4, qubodup | CC0 | https://freesound.org/people/qubodup/sounds/162414/ |
| air.mp3 — propeller | Airplane inside ambient - cessna 414 condenser, Daveshu88 | CC0 | https://freesound.org/people/Daveshu88/sounds/325845/ |
| steps.mp3 — road | Footsteps on concrete, florianreichelt | CC0 | https://freesound.org/people/florianreichelt/sounds/459964/ |
| steps.mp3 — grass | Footsteps_Grass_1.wav, SilentStrikeZ | CC0 | https://freesound.org/people/SilentStrikeZ/sounds/389625/ |
| steps.mp3 — indoors | Footsteps on wooden flooring.wav, Rickmk2 | CC0 | https://freesound.org/people/Rickmk2/sounds/164315/ |
| blast.mp3 — explosions | Explosion_Debris_Short_Stereo.wav, Nox_Sound | CC0 | https://freesound.org/people/Nox_Sound/sounds/560510/ |
| blast.mp3 — explosions | Bomb Explosion, LilMati | CC0 | https://freesound.org/people/LilMati/sounds/523365/ |
| blast.mp3 — explosions | Explosion and Rubble/Debris, deleted_user_1887925 | CC0 | https://freesound.org/people/deleted_user_1887925/sounds/132929/ |
| moto.mp3 — motorcycle | Ducati Panigale V4.wav, rsn267 | CC0 | https://freesound.org/people/rsn267/sounds/584115/ |
| truck.mp3 — truck and van engine | Bus Motor/Engine Sound Loop, qubodup | CC0 | https://freesound.org/people/qubodup/sounds/54909/ |
| sport.mp3 — sports car engine | S63 AMG V8 Engine Revs, marcelweiss | CC0 | https://freesound.org/people/marcelweiss/sounds/505321/ |
| storm.mp3 — strong wind | Strong wind, lextrack | CC0 | https://freesound.org/s/344887/ |
| storm.mp3 — howling wind | Wind Howling and whistling and banging louder.wav, markdmurray | CC0 | https://freesound.org/s/468209/ |
| storm.mp3 — earthquake | Earthquake - COMP, JohannWard | CC0 | https://freesound.org/s/883348/ |
| storm.mp3 — sirens | Tornado Warning Siren, Qvantor | CC0 | https://freesound.org/s/882920/ |
| foley.mp3 — swings | Whoosh, qubodup | CC0 | https://freesound.org/people/qubodup/sounds/60013/ |
| foley.mp3 — swings | Swing Woosh, Jofae | CC0 | https://freesound.org/people/Jofae/sounds/389590/ |
| foley.mp3 — till | Cash Register Purchase, Zott820 | CC0 | https://freesound.org/people/Zott820/sounds/209578/ |
| foley.mp3 — parachute | Parachute Opening 2 Options, 2create | CC0 | https://freesound.org/people/2create/sounds/620310/ |
| foley.mp3 — water | Foley_Natural_Water_Jump_Mono.wav, Nox_Sound | CC0 | https://freesound.org/people/Nox_Sound/sounds/585744/ |
| foley.mp3 — water | POOL SWIMMING R-L, tbsounddesigns | CC0 | https://freesound.org/people/tbsounddesigns/sounds/530158/ |
| nature.mp3 — birds | Park ambience - mostly birds, Mafon2 | CC0 | https://freesound.org/people/Mafon2/sounds/274175/ |
| nature.mp3 — crickets | crickets, FreethinkerAnon | CC0 | https://freesound.org/people/FreethinkerAnon/sounds/129678/ |
| air.mp3 — propeller layer | Propeller Plane, clif_creates | CC0 | https://freesound.org/people/clif_creates/sounds/251971/ |
| sport.mp3 — electric motor | Some sounds, Ziph | CC0 | https://opengameart.org/content/some-sounds-0 |
| reload.mp3 — reload sounds | sound 171208, brianhanson2nd | CC0 | https://freesound.org/s/171208/ |
| reload.mp3 — reload sounds | sound 738334, SuHomunRiko | CC0 | https://freesound.org/s/738334/ |
| reload.mp3 — reload sounds | sound 263513, wadaltmon | CC0 | https://freesound.org/s/263513/ |
| reload.mp3 — reload sounds | sound 660975, mchrpt | CC0 | https://freesound.org/s/660975/ |
| reload.mp3 — reload sounds | sound 854486, serøutōnin--deprivəd | CC0 | https://freesound.org/s/854486/ |
| reload.mp3 — reload sounds | sound 882671, serøutōnin--deprivəd | CC0 | https://freesound.org/s/882671/ |
| reload.mp3 — reload sounds | sound 693125, serøutōnin--deprivəd | CC0 | https://freesound.org/s/693125/ |
| reload.mp3 — reload sounds | sound 881371, serøutōnin--deprivəd | CC0 | https://freesound.org/s/881371/ |
| reload.mp3 — reload sounds | sound 370345, Zott820 | CC0 | https://freesound.org/s/370345/ |
| reload.mp3 — reload sounds | sound 108793, CeebFrack | CC0 | https://freesound.org/s/108793/ |
| reload.mp3 — reload sounds | sound 52202, sentryx86 | CC0 | https://freesound.org/s/52202/ |
| reload.mp3 — reload sounds | sound 210102, GrayJoy | CC0 | https://freesound.org/s/210102/ |
| reload.mp3 — reload sounds | sound 773860, MrGungus | CC0 | https://freesound.org/s/773860/ |

**All spoken lines** (`v-*.mp3`, `n.bin`) are machine-generated Korean speech, not recordings of people: made with [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (Supertone Inc., model under the BigScience Open RAIL-M License) by `source/tools/sound/korean.py` and `lines.py`, then processed. `crowd.mp3` was mixed from the earlier English lines, generated with Kokoro-82M (hexgrad, Apache License 2.0) through kokoro-onnx (MIT).

**Live data** (asked while playing, nothing is stored here): weather measured at Gimpo Airport from the [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/); weather of Seoul from [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0; earthquakes from the U.S. Geological Survey, public domain.

**Map of Seoul** (`assets/seoul/*.bin`): streets, buildings, parks, water, railways, stations and place names from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, Open Database License (ODbL) 1.0. The files here are a database derived from it (simplified and packed by `source/tools/seoul`) and are available under the same licence. Shop and brand names are invented.

**Buildings of Seoul**: outlines, floors, heights and uses from GIS건물통합정보 (integrated building information, 2026-12-09) by 국토교통부, the Ministry of Land, Infrastructure and Transport of Korea, through [V-World](https://www.vworld.kr), [CC BY](https://creativecommons.org/licenses/by/4.0/). Changed: simplified, joined with the OpenStreetMap buildings, and cut back where a street of the game runs.

**Heights of the ground in Seoul**: Copernicus DEM GLO-30. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.
