// Additional mechanics from the uploaded sourcebooks. Situational rules remain
// linked to their source rather than being applied as unconditional bonuses.
export const RACE_OPTIONS = [
 {id:'goliath',name:'Goliath',size:'Medium',speed:30,adjust:{str:4,dex:-2,con:2},levelAdjustment:1,skills:{'sense-motive':2},bookId:'races-of-stone',ref:'races-of-stone-race-goliath-racial-traits',summary:'Powerful build, mountain movement, and acclimation. Level adjustment +1; reach and AC use Medium size.'},
 {id:'whisper-gnome',name:'Whisper Gnome',size:'Small',speed:30,adjust:{str:-2,dex:2,con:2,cha:-2},skills:{hide:4,'move-silently':4,listen:2,spot:2},bookId:'races-of-stone',ref:'races-of-stone-race-whisper-gnome-racial-traits',summary:'Darkvision, low-light vision, silence, and keen senses. Racial skills and Small size are calculated.'},
 {id:'dream-dwarf',name:'Dream Dwarf',size:'Medium',speed:20,adjust:{con:2,dex:-2},bookId:'races-of-stone',ref:'races-of-stone-race-dream-dwarf-racial-traits',summary:'Dream sight, stonecunning, and stability. Movement is not reduced by armor.'},
 {id:'changeling',name:'Changeling',size:'Medium',speed:30,adjust:{},skills:{bluff:2,intimidate:2,'sense-motive':2},bookId:'eberron-campaign-setting',ref:'eberron-campaign-setting-race-changeling-racial-traits',summary:'Minor change shape at will; bonuses against sleep and charm apply only to those effects.'},
 {id:'kalashtar',name:'Kalashtar',size:'Medium',speed:30,adjust:{},skills:{bluff:2,diplomacy:2,intimidate:2},bookId:'eberron-campaign-setting',ref:'eberron-campaign-setting-race-kalashtar-racial-traits',summary:'Naturally psionic: one bonus power point per character level. Mindlink and mental defenses are source-linked.'},
 {id:'shifter',name:'Shifter',size:'Medium',speed:30,adjust:{dex:2,int:-2,cha:-2},skills:{balance:2,climb:2,jump:2},bookId:'eberron-campaign-setting',ref:'eberron-campaign-setting-race-shifter-racial-traits',summary:'Choose a shifter trait. Shifting is a limited-duration racial ability; record its bonuses as an active effect.'},
 {id:'warforged',name:'Warforged',size:'Medium',speed:30,adjust:{con:2,wis:-2,cha:-2},bookId:'eberron-campaign-setting',ref:'eberron-campaign-setting-race-warforged-racial-traits',summary:'Living construct; composite plating +2 armor and 5% arcane failure. Cannot heal naturally. Body feats replace plating.'},
 {id:'illumian',name:'Illumian',size:'Medium',speed:30,adjust:{},bookId:'races-of-destiny',ref:'races-of-destiny-race-illumian-racial-traits',summary:'Choose power sigils and an illumian word; their effects depend on that choice and have linked rules.'},
 {id:'raptoran',name:'Raptoran',size:'Medium',speed:30,adjust:{},skills:{jump:10,spot:2},bookId:'races-of-the-wild',ref:'races-of-the-wild-race-raptoran-racial-traits',summary:'Gliding; limited flight begins at 5 HD and improves at 10 HD. Flight depends on load and fatigue.'},
 {id:'killoren',name:'Killoren',size:'Medium',speed:30,adjust:{},skills:{'handle-animal':2,survival:2},bookId:'races-of-the-wild',ref:'races-of-the-wild-race-killoren-racial-traits',summary:'Fey; manifest an aspect of nature each day. Aspect benefits are chosen and tracked separately.'},
 {id:'hadozee',name:'Hadozee',size:'Medium',speed:30,adjust:{dex:2,cha:-2},skills:{balance:4,climb:4},bookId:'stormwrack',ref:'stormwrack-race-hadozee-racial-traits',summary:'Gliding and climbing traits; favored class rogue.'},
 {id:'darfellan',name:'Darfellan',size:'Medium',speed:20,adjust:{str:2,dex:-2},bookId:'stormwrack',ref:'stormwrack-race-darfellan-racial-traits',summary:'Swim speed 40 ft., hold breath, echolocation in water, and a natural bite. See racial rules for aquatic checks.'},
 {id:'aventi',name:'Aventi',size:'Medium',speed:30,adjust:{},bookId:'stormwrack',ref:'stormwrack-race-aventi-racial-traits',summary:'Aquatic human; swim speed 30 ft. and amphibious. This race does not receive human bonus feats or skill points.'},
 {id:'spellscale',name:'Spellscale',size:'Medium',speed:30,adjust:{con:-2,cha:2},bookId:'races-of-the-dragon',ref:'races-of-the-dragon-race-spellscale-racial-traits',summary:'Dragonblood subtype, low-light vision, and blood quickening rituals.'},
];

export const WARLOCK_KNOWN=[1,2,2,3,3,4,4,5,5,6,7,7,8,8,9,10,10,11,11,12];
export const WARLOCK_BLAST=[1,1,2,2,3,3,4,4,5,5,6,6,6,7,7,7,8,8,8,9];
export const ADEPT_KNOWN=[1,1,2,2,2,3,3,4,4,4,5,5,6,6,6,7,7,8,8,8];
export const PP_TABLES={
 ardent:[2,6,11,17,25,35,46,58,72,88,106,126,147,170,195,221,250,280,311,343],
 lurk:[1,2,3,5,7,11,15,19,23,27,35,43,51,59,67,79,91,103,115,127],
 divineMind:[0,1,2,3,4,6,8,10,12,14,18,22,26,30,35,40,45,50,55,62],
};

export function swashbucklerLevel(ch,classes,hasFeat){
 return (classes.swashbuckler||0)+(hasFeat(ch,'Daring Outlaw')?(classes.rogue||0):0)+(hasFeat(ch,'Daring Warrior')?(classes.fighter||0):0);
}
