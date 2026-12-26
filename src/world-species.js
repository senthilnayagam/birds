// Species grouped by featured region. Many of their natural ranges span borders
// or continents. These are representative regions for browsing and flock presets.
export const worldSpecies = {
  Africa:[
    ['african-fish-eagle','African Fish Eagle','Icthyophaga vocifer','Sky','raptor',70,'White head and chest, chestnut belly, and a yellow cere.',
      ['#583d30','#eee6d4','#945436','#373034','#514a46','#d3a446'],
      {cruiseSpeed:5.4,bulk:1.22,neck:'#ede5d7',throat:'#efebe0',breast:'#eee7da',flightStyle:'water-soar',air:.73,preferred:['tree','exposed']}],
    ['lilac-breasted-roller','Lilac-breasted Roller','Coracias caudatus','Woodland','crow',36,'Lilac breast, turquoise belly, and two long outer tail feathers.',
      ['#a78c5d','#78a17f','#4fadba','#397fa3','#35343a','#af8c65'],
      {cruiseSpeed:6.0,throat:'#b67bad',breast:'#b582b2',broad:true,bar:'#76c6d4',tips:'#445880',streamers:.21,excursion:'pounce',preferred:['exposed','tree']}],
    ['southern-carmine-bee-eater','Southern Carmine Bee-eater','Merops nubicoides','Woodland','sunbird',34,'Carmine plumage, a turquoise crown, and narrow central tail streamers.',
      ['#a94659','#4a99a0','#b64054','#ad5069','#42323a','#64514e'],
      {cruiseSpeed:7.1,eyePatch:'#373641',throat:'#b9455c',tail:1.37,streamers:.20,centralStreamers:true,excursion:'bee',preferred:['exposed','shore']}],
    ['grey-crowned-crane','Grey Crowned Crane','Balearica regulorum','Water','crane',105,'A fan of golden crown feathers, white cheeks, and a red throat wattle.',
      ['#777e7e','#33353a','#929995','#e5dfd3','#514b49','#4d4e4b'],
      {cruiseSpeed:5.5,crest:'#cca243',crestStyle:'fan',cheek:'#eee7d9',throat:'#b52f36',tips:'#4b4849',ground:'stalk',air:.24,preferred:['wade','ground']}]
  ],
  Europe:[
    ['european-robin','European Robin','Erithacus rubecula','Woodland','songbird',14,'Orange-red face and breast against an olive-brown back.',
      ['#7e745d','#85755e','#c5b9a9','#766c58','#3f3832','#9c7961'],
      {cruiseSpeed:3.8,headSize:.086,cheek:'#c46c35',throat:'#cb6b35',breast:'#c96a36',ground:'hop',flightStyle:'cover',air:.28,preferred:['ground','low']}],
    ['eurasian-magpie','Eurasian Magpie','Pica pica','Urban','crow',46,'Black-and-white body with an iridescent, graduated tail.',
      ['#2a2e36','#242831','#e4e0d5','#2d374e','#262527','#3b393c'],
      {cruiseSpeed:5.7,tail:1.86,tailColor:'#345961',broad:true,bar:'#ede8df',cheek:'#262a32',ground:'walk',air:.39,preferred:['tree','ground','wall']}],
    ['atlantic-puffin','Atlantic Puffin','Fratercula arctica','Water','puffin',29,'Breeding plumage with pale cheeks, orange feet, and a deep multicolored bill.',
      ['#303742','#303640','#eee8dc','#393f48','#b94b3c','#d87737'],
      {cruiseSpeed:8.6,cheek:'#e5e1d5',iris:'#6d6967',headSize:.115,flightStyle:'water-dart',air:.44,preferred:['dry','shore']}],
    ['european-goldfinch','European Goldfinch','Carduelis carduelis','Woodland','songbird',13,'Red face, cream cheeks, and a bright yellow band on dark wings.',
      ['#a57f61','#29282a','#d6cab6','#313135','#c0a991','#99786a'],
      {cruiseSpeed:4.8,cheek:'#e4ddd0',faceMask:'#bc3d3d',broad:true,bar:'#e6c744',flightPatch:'#dfbd39',flightStyle:'cover',air:.41,preferred:['low','tree','ground']}]
  ],
  'North America':[
    ['bald-eagle','Bald Eagle','Haliaeetus leucocephalus','Sky','raptor',88,'An adult’s white head and tail contrast with chocolate wings and a yellow bill.',
      ['#564235','#f1e9dc','#614b3b','#4e4039','#ddb249','#d1a046'],
      {cruiseSpeed:5.9,headSize:.103,bulk:1.25,neck:'#f0e9da',tailColor:'#f3eadb',iris:'#ddc884',flightStyle:'thermal',air:.75,preferred:['tree','exposed']}],
    ['northern-cardinal','Northern Cardinal','Cardinalis cardinalis','Woodland','songbird',22,'Adult male with scarlet plumage, a pointed crest, and a black mask.',
      ['#b8393d','#c73b3d','#c04b46','#93333a','#d86b44','#806757'],
      {cruiseSpeed:4.5,crest:'#c43c42',crestStyle:'sweep',faceMask:'#2f292a',tail:1.35,ground:'hop',air:.30,preferred:['low','ground','tree']}],
    ['blue-jay','Blue Jay','Cyanocitta cristata','Woodland','crow',28,'Blue crest, pale belly, and dark bars across the blue wings.',
      ['#5586ad','#709fc0','#ddd9d2','#4676ac','#33353b','#47464b'],
      {cruiseSpeed:5.6,bulk:.87,crest:'#649ac2',crestStyle:'sweep',neck:'#303541',cheek:'#dfddd6',bar:'#303c57',doubleBar:true,tips:'#364e76',tail:1.25,air:.40,preferred:['tree','ground']}],
    ['ruby-throated-hummingbird','Ruby-throated Hummingbird','Archilochus colubris','Woodland','hummingbird',9,'Adult male with green upperparts, ruby throat, and a long slender bill.',
      ['#478261','#57916b','#c5c8ac','#475751','#353537','#444446'],
      {cruiseSpeed:7.4,throat:'#bd3147',iridescence:true,excursion:'hover',flightStyle:'hover',air:.46,preferred:['flower','low']}]
  ],
  'South America':[
    ['scarlet-macaw','Scarlet Macaw','Ara macao','Woodland','parrot',85,'Scarlet body, pale bare face, and yellow and blue across the wings.',
      ['#bb383a','#cd4345','#c24241','#38639a','#deceb3','#6e635c'],
      {cruiseSpeed:8.1,bulk:1.14,headSize:.107,cheek:'#eee6d8',broad:true,bar:'#e4bb49',flightPatch:'#e9c449',tail:1.34,tailColor:'#9e3e55',flightStyle:'direct',air:.56,preferred:['tree']}],
    ['toco-toucan','Toco Toucan','Ramphastos toco','Woodland','toucan',59,'A huge orange bill with a black tip, white throat, and dark plumage.',
      ['#313439','#2d3034','#38383b','#2d3137','#eb9240','#77737a'],
      {cruiseSpeed:5.1,eyePatch:'#cd843d',iris:'#557fa1',throat:'#eee7dd',breast:'#e8e3db',excursion:'canopy',air:.30,preferred:['tree']}],
    ['andean-condor','Andean Condor','Vultur gryphus','Sky','condor',115,'Broad dark wings with pale panels, a white neck ruff, and a bare head.',
      ['#333438','#956e61','#343439','#31323b','#716d65','#665f5e'],
      {cruiseSpeed:5.2,neck:'#e0d8ca',broad:true,bar:'#e7e2d7',flightPatch:'#d8d6cf',headSize:.067,flightStyle:'thermal',air:.86,preferred:['exposed','ground']}],
    ['great-kiskadee','Great Kiskadee','Pitangus sulphuratus','Woodland','myna',23,'Yellow underparts, a black mask, and a bold white stripe above the eye.',
      ['#8e634e','#3a3530','#d5b644','#8a5945','#3b3531','#61554a'],
      {cruiseSpeed:5.4,brow:'#ece5d7',throat:'#f0e7d9',excursion:'sally',air:.35,preferred:['exposed','tree']}]
  ],
  Oceania:[
    ['laughing-kookaburra','Laughing Kookaburra','Dacelo novaeguineae','Woodland','kingfisher',43,'Cream head, dark eye stripe, and a stout two-tone bill.',
      ['#806958','#d9cbb4','#e4d9c2','#725b50','#514841','#817161'],
      {cruiseSpeed:6.1,eyePatch:'#765747',bar:'#77a5ad',tail:1.34,tailColor:'#926749',excursion:'pounce',air:.30,preferred:['exposed','tree']}],
    ['rainbow-lorikeet','Rainbow Lorikeet','Trichoglossus moluccanus','Woodland','parrot',29,'Blue head, orange-red chest, green wings, and a bright orange bill.',
      ['#568747','#4b53a2','#50629b','#4b8740','#d57c43','#82756a'],
      {cruiseSpeed:8.2,breast:'#d7693d',throat:'#cf6343',neck:'#97a951',flightStyle:'direct',formation:.46,air:.57,preferred:['tree']}],
    ['superb-fairywren','Superb Fairywren','Malurus cyaneus','Woodland','songbird',14,'Breeding male with a vivid blue crown, dark mask, and cocked blue tail.',
      ['#344653','#3f86b0','#d3d2c4','#66594f','#323437','#6d655b'],
      {cruiseSpeed:3.6,cheek:'#6ba4cd',faceMask:'#2a303b',tail:1.47,tailColor:'#567cb0',tailLift:.58,tailFlick:.20,ground:'hop',flightStyle:'cover',air:.24,preferred:['low','ground']}],
    ['sulphur-crested-cockatoo','Sulphur-crested Cockatoo','Cacatua galerita','Woodland','parrot',48,'White body, swept yellow crest, and a dark hooked bill.',
      ['#e6e2d6','#eae5d8','#e9e5d9','#e0dcd1','#424344','#777875'],
      {cruiseSpeed:6.5,headSize:.105,crest:'#e4c54d',crestStyle:'sweep',flightPatch:'#e6d78c',tail:.56,flightStyle:'direct',air:.51,preferred:['tree','ground']}]
  ],
  Antarctica:[
    ['snow-petrel','Snow Petrel','Pagodroma nivea','Water','seabird',36,'White plumage with a small black bill and blue-grey feet.',
      ['#ebe8e1','#f0eee6','#eeebe4','#eae8df','#323337','#747d90'],
      {cruiseSpeed:7.1,flightStyle:'ocean',air:.83,preferred:['dry','shore']}],
    ['cape-petrel','Cape Petrel','Daption capense','Water','seabird',39,'Black head and white panels on dark patterned wings.',
      ['#52535a','#37383d','#e8e4db','#45464d','#343438','#626066'],
      {cruiseSpeed:7.3,flightStyle:'ocean',air:.85,wingSpots:'#e9e5dc',flightPatch:'#e4e1d9',preferred:['dry','shore']}],
    ['south-polar-skua','South Polar Skua','Stercorarius maccormicki','Water','seabird',54,'Broad dark wings with pale flashes and a strong dark bill.',
      ['#6f6053','#887d6b','#a3947c','#534c46','#424039','#625d55'],
      {cruiseSpeed:7.8,bulk:1.21,flightStyle:'ocean',air:.71,flightPatch:'#e0d9ca',preferred:['ground','dry']}],
    ['antarctic-tern','Antarctic Tern','Sterna vittata','Water','tern',37,'Black cap, pale body, red bill and feet, and a deeply forked tail.',
      ['#b5bec7','#2a2d34','#e3e5e4','#a5afbb','#bb4346','#b94b4d'],
      {cruiseSpeed:8.5,cheek:'#e8e7df',fork:true,streamers:.085,tips:'#515d6b',flightStyle:'ocean',air:.82,preferred:['shore','dry']}]
  ]
};
