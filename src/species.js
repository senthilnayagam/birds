import { worldSpecies } from './world-species.js';
import { traits } from './species-traits.js';

const asianSpecies = [
  // ID, common name, scientific name, habitat, morphology, length (cm), field mark, plumage, special markings
  ['house-crow', 'House Crow', 'Corvus splendens', 'Urban', 'crow', 42, 'Charcoal plumage with a smoky grey neck and breast.', ['#414448','#222426','#6a6e70','#25292c','#27272a','#29292b'], { cruiseSpeed:5.4, bulk:.84, neck:'#62676b', ground:'walk', air:.42, preferred:['tree','ground','wall'] }],
  ['common-myna', 'Common Myna', 'Acridotheres tristis', 'Urban', 'myna', 24, 'Black hood, yellow eye patch and a white flash in flight.', ['#77503a','#24262a','#9c7253','#303132','#e2ac30','#d9a12c'], { cruiseSpeed:4.5, eyePatch:'#efbf3f', flightPatch:'#f6ebd9', ground:'walk', air:.30, preferred:['ground','wall','tree'] }],
  ['rock-pigeon', 'Rock Pigeon', 'Columba livia', 'Urban', 'dove', 32, 'Blue-grey body, iridescent neck and two dark wing bars.', ['#74818e','#536371','#9aa3a8','#697688','#444852','#be6573'], { cruiseSpeed:8.0, neck:'#536c72', iridescence:true, bar:'#353a40', doubleBar:true, ground:'bob', air:.62, formation:.48, preferred:['ground','wall','tree'] }],
  ['house-sparrow', 'House Sparrow', 'Passer domesticus', 'Urban', 'songbird', 15, 'Chestnut back, grey crown and the male’s black bib.', ['#896043','#77716c','#c3b9a9','#644937','#34302d','#aa7a60'], { cruiseSpeed:4.4, cheek:'#d0c3b6', throat:'#35302c', bar:'#c1ac94', ground:'hop', flightStyle:'cover', air:.29, preferred:['ground','low','wall'] }],
  ['spotted-dove', 'Spotted Dove', 'Spilopelia chinensis', 'Urban', 'dove', 30, 'Pink-grey body and a black collar dotted with white.', ['#947c72','#a39393','#c5a39c','#7c6660','#434145','#b47376'], { cruiseSpeed:6.4, neck:'#373139', spots:'#e8d8cb', ground:'bob', air:.26, preferred:['ground','ground','tree'] }],
  ['laughing-dove', 'Laughing Dove', 'Spilopelia senegalensis', 'Urban', 'dove', 25, 'Rosy breast with a dark speckled necklace.', ['#a16c56','#ab7d7e','#c38c87','#7c6866','#433e3f','#af6c71'], { cruiseSpeed:6.0, neck:'#ad7258', spots:'#422e2f', ground:'bob', air:.24, preferred:['ground','ground','tree'] }],
  ['large-billed-crow', 'Large-billed Crow', 'Corvus macrorhynchos', 'Urban', 'crow', 50, 'An all-black crow with a deep, arched bill.', ['#282c34','#242429','#30343c','#22252e','#222126','#28282b'], { cruiseSpeed:5.6, bulk:1.12, ground:'walk', air:.42, preferred:['tree','ground','wall'] }],
  ['white-wagtail', 'White Wagtail', 'Motacilla alba', 'Urban', 'songbird', 19, 'Black bib, white face and a long, slender tail.', ['#777e85','#24282f','#e6e6e1','#393c45','#444449','#49464b'], { cruiseSpeed:4.8, bulk:.68, tail:1.72, cheek:'#f7f2e9', throat:'#24282f', bar:'#e8e6dc', ground:'wag', flightStyle:'cover', air:.28, preferred:['ground','ground','wall'] }],
  ['rose-ringed-parakeet', 'Rose-ringed Parakeet', 'Psittacula krameri', 'Woodland', 'parrot', 41, 'Bright green plumage, red hooked bill and a long pointed tail.', ['#78ac44','#8abc50','#a9c650','#528745','#c83f3a','#727e65'], { cruiseSpeed:8.4, neckRing:'#c7797c', flightStyle:'direct', formation:.58, preferred:['tree'] }],
  ['red-vented-bulbul', 'Red-vented Bulbul', 'Pycnonotus cafer', 'Woodland', 'songbird', 20, 'Dark crest and a bright red vent below the tail.', ['#7a6556','#28282b','#b2a096','#58483e','#303033','#555457'], { cruiseSpeed:3.9, crest:'#27282b', crestHeight:.049, vent:'#cd3537', excursion:'shrub', air:.33, preferred:['low','tree'] }],
  ['red-whiskered-bulbul', 'Red-whiskered Bulbul', 'Pycnonotus jocosus', 'Woodland', 'songbird', 20, 'Tall pointed crest, white cheeks and a red cheek spot.', ['#796b58','#302b2d','#e3d9cb','#584c45','#312d30','#645553'], { cruiseSpeed:4.0, crest:'#282528', crestHeight:.116, cheek:'#f4efe4', faceSpot:'#c22c34', vent:'#cc4241', excursion:'shrub', air:.31, preferred:['low','tree'] }],
  ['yellow-billed-babbler', 'Yellow-billed Babbler', 'Argya affinis', 'Woodland', 'songbird', 24, 'Soft grey-brown plumage, pale eyes and a yellow bill.', ['#8b7b62','#a39a83','#c3b79c','#796b56','#d4b759','#a58d54'], { cruiseSpeed:3.0, tail:1.3, iris:'#b4b99d', ground:'hop', formation:.36, flightStyle:'cover', air:.22, preferred:['ground','ground','low'] }],
  ['jungle-babbler', 'Jungle Babbler', 'Argya striata', 'Woodland', 'songbird', 25, 'Earth-brown plumage, pale eye and a long tail.', ['#8b7a63','#968b77','#b8a78a','#76614b','#d3ad55','#a27452'], { cruiseSpeed:3.2, tail:1.35, iris:'#e3d6a0', scruff:'#b1a38f', ground:'hop', formation:.38, flightStyle:'cover', air:.20, preferred:['ground','ground','low'] }],
  ['asian-koel', 'Asian Koel', 'Eudynamys scolopaceus', 'Woodland', 'crow', 43, 'The male has glossy dark plumage, a red eye and a pale bill.', ['#262b36','#252a35','#2d3039','#242832','#a7b098','#626d68'], { cruiseSpeed:5.7, iris:'#cb4442', tail:1.4, bulk:.71, headSize:.076, excursion:'canopy', air:.26, preferred:['tree'] }],
  ['black-drongo', 'Black Drongo', 'Dicrurus macrocercus', 'Woodland', 'songbird', 28, 'Glossy black silhouette with a deeply forked tail.', ['#262b34','#20232c','#303843','#272d3a','#26252a','#363943'], { cruiseSpeed:6.2, fork:true, tail:1.8, iris:'#9c4c43', excursion:'sally', air:.31, preferred:['exposed','tree'] }],
  ['oriental-magpie-robin', 'Oriental Magpie-Robin', 'Copsychus saularis', 'Woodland', 'songbird', 20, 'A black-and-white male with a bold white wing stripe.', ['#252b35','#222631','#ece8dd','#292f3b','#28282b','#454348'], { cruiseSpeed:3.7, broad:true, bar:'#f5efe1', tail:1.5, tailLift:.27, tailFlick:.20, ground:'hop', flightStyle:'cover', air:.25, preferred:['ground','low','ground'] }],
  ['purple-sunbird', 'Purple Sunbird', 'Cinnyris asiaticus', 'Woodland', 'sunbird', 10, 'The breeding male shimmers blue-violet with a curved bill.', ['#493d69','#453e67','#403451','#292940','#332d38','#515060'], { cruiseSpeed:4.1, throat:'#394b84', iridescence:true, bulk:.79, headSize:.074, excursion:'flower', air:.31, preferred:['flower','low'] }],
  ['indian-robin', 'Indian Robin', 'Copsychus fulicatus', 'Woodland', 'songbird', 17, 'Dark upperparts, raised tail and rust-red vent.', ['#433734','#29272b','#494043','#353235','#322e32','#4b4342'], { cruiseSpeed:3.5, tail:1.3, vent:'#a45432', bar:'#ded4c6', tailLift:.58, tailFlick:.17, ground:'hop', flightStyle:'cover', air:.24, preferred:['ground'] }],
  ['greater-coucal', 'Greater Coucal', 'Centropus sinensis', 'Woodland', 'crow', 48, 'Chestnut wings, black body and a long graduated tail.', ['#30303a','#262832','#353242','#9e523b','#2a292f','#4b4245'], { cruiseSpeed:3.4, iris:'#b8463e', tail:1.55, ground:'walk', footStride:1.05, excursion:'cover', air:.17, preferred:['ground','ground','low'] }],
  ['coppersmith-barbet', 'Coppersmith Barbet', 'Psilopogon haemacephalus', 'Woodland', 'songbird', 17, 'Green body, red forehead and a yellow throat.', ['#678347','#8a9a41','#a2ab58','#4d7040','#505050','#867c60'], { cruiseSpeed:4.2, cheek:'#dad259', crown:'#bd443f', throat:'#d9bb45', headSize:.109, excursion:'canopy', air:.20, preferred:['tree'] }],
  ['indian-roller', 'Indian Roller', 'Coracias benghalensis', 'Woodland', 'crow', 31, 'Turquoise crown and electric blue flight feathers.', ['#8b746d','#65a8a3','#9b7b76','#3c6f9e','#3a3838','#be8a5f'], { cruiseSpeed:5.8, broad:true, bar:'#69bdd2', flightPatch:'#568fe3', tailColor:'#496b9c', excursion:'pounce', air:.30, preferred:['exposed','tree'] }],
  ['indian-peafowl', 'Indian Peafowl', 'Pavo cristatus', 'Woodland', 'peafowl', 115, 'The male has a blue neck, upright crest and long eyespot train.', ['#566e38','#316691','#32679d','#9d5d39','#ad9e82','#80706c'], { cruiseSpeed:4.3, crest:'#426c88', neck:'#2d6d9e', train:true, cheek:'#dfddcd', ground:'walk', footStride:1.35, flightStyle:'roost', air:.13, preferred:['ground','ground','ground','tree'] }],
  ['asian-palm-swift', 'Asian Palm Swift', 'Cypsiurus balasiensis', 'Sky', 'swift', 13, 'Narrow swept wings and a long forked tail.', ['#6f675f','#797167','#a49787','#595452','#3e3838','#635754'], { cruiseSpeed:9.6, fork:true, preferred:['palm'], flightStyle:'swift', air:.94 }],
  ['barn-swallow', 'Barn Swallow', 'Hirundo rustica', 'Sky', 'swift', 18, 'Blue-black back, rust throat and trailing tail streamers.', ['#394858','#37485b','#e3cbb3','#344354','#34313a','#55484a'], { cruiseSpeed:9.1, fork:true, streamers:.24, throat:'#ad593f', preferred:['exposed','wall'], flightStyle:'swallow', air:.86 }],
  ['black-kite', 'Black Kite', 'Milvus migrans', 'Sky', 'raptor', 58, 'Broad fingered wings and a shallow fork in the tail.', ['#76583e','#95816c','#896d54','#5b4536','#444247','#caa24b'], { cruiseSpeed:4.7, forkDepth:.18, iris:'#b99451', flightStyle:'thermal', preferred:['exposed','tree'], air:.76 }],
  ['brahminy-kite', 'Brahminy Kite', 'Haliastur indus', 'Sky', 'raptor', 48, 'White head and breast against chestnut wings.', ['#955332','#ece8df','#efebe4','#a35e42','#bbb490','#c19555'], { cruiseSpeed:5.0, neck:'#e7e3db', tips:'#583346', flightStyle:'water-soar', preferred:['exposed','tree'], air:.70 }],
  ['shikra', 'Shikra', 'Accipiter badius', 'Sky', 'raptor', 31, 'Grey upperparts, orange-barred breast and a reddish eye.', ['#728189','#7b8c91','#cfa48d','#5e6d75','#5b5651','#c3a050'], { cruiseSpeed:7.6, iris:'#c86447', tail:1.25, breastBars:'#9f684e', bar:'#a6a09a', excursion:'hawk', flightStyle:'hawk', preferred:['tree'], air:.42 }],
  ['white-throated-kingfisher', 'White-throated Kingfisher', 'Halcyon smyrnensis', 'Water', 'kingfisher', 27, 'Bright blue back, chestnut head and white throat.', ['#317d99','#884336','#a14e3c','#236889','#c55742','#b65640'], { cruiseSpeed:7.9, throat:'#f2eae1', bar:'#b1d7e0', excursion:'kingfisher', preferred:['shore','exposed'] }],
  ['common-kingfisher', 'Common Kingfisher', 'Alcedo atthis', 'Water', 'kingfisher', 16, 'A blue-and-orange body and a long dagger-like bill.', ['#327f9a','#3f7d8e','#c17845','#316a82','#333942','#b87051'], { cruiseSpeed:8.6, cheek:'#c48450', throat:'#e7dfcf', excursion:'plunge', preferred:['shore'], flightStyle:'water-dart' }],
  ['green-bee-eater', 'Green Bee-eater', 'Merops orientalis', 'Water', 'sunbird', 18, 'Leaf-green plumage, dark eye stripe and tail streamers.', ['#77a84a','#a3a350','#9abb62','#638344','#343732','#665847'], { cruiseSpeed:6.6, eyePatch:'#292d2c', throat:'#77aaa0', tail:1.33, streamers:.19, centralStreamers:true, bulk:.79, excursion:'bee', preferred:['exposed','shore'] }],
  ['little-egret', 'Little Egret', 'Egretta garzetta', 'Water', 'heron', 60, 'White plumage, black bill and legs, yellow feet.', ['#e6e1d1','#f3efe3','#f4eee1','#e7e5d9','#35373b','#414245'], { cruiseSpeed:4.9, feet:'#d6ae41', ground:'stalk', preferred:['wade','wade','tree'], air:.24 }],
  ['indian-pond-heron', 'Indian Pond-Heron', 'Ardeola grayii', 'Water', 'heron', 44, 'Buff-brown at rest with brilliant white wings in flight.', ['#9c8261','#a79577','#d0c0a4','#e8e3d6','#bab071','#a48e57'], { cruiseSpeed:4.6, folded:'#967b5b', ground:'wait', preferred:['wade','wade','tree'], air:.19 }],
  ['little-cormorant', 'Little Cormorant', 'Microcarbo niger', 'Water', 'cormorant', 51, 'Dark body, long neck and a small hook at the tip of the bill.', ['#303238','#34333a','#3d3c42','#33343b','#887969','#4b4848'], { cruiseSpeed:6.7, throat:'#a5917d', excursion:'swim', preferred:['dry'], air:.25 }],
  ['black-headed-ibis', 'Black-headed Ibis', 'Threskiornis melanocephalus', 'Water', 'ibis', 72, 'White plumage and a naked black head with a curved bill.', ['#dedfd3','#37383e','#ebe8dc','#dadbcf','#33353a','#4e4f52'], { cruiseSpeed:5.5, neck:'#393a42', ground:'probe', preferred:['wade','wade','tree'], air:.29, formation:.59 }],
  ['asian-openbill', 'Asian Openbill', 'Anastomus oscitans', 'Water', 'stork', 75, 'Pale stork with dark flight feathers and a heavy bill.', ['#c5c2b6','#d5d0be','#dad6c7','#d6d2c1','#8e8672','#967770'], { cruiseSpeed:5.3, tips:'#34373e', ground:'probe', preferred:['wade','wade','tree'], air:.32 }],
  ['red-wattled-lapwing', 'Red-wattled Lapwing', 'Vanellus indicus', 'Water', 'wader', 33, 'Dark chest, white sides and red wattles at the eye.', ['#8b7157','#26292d','#e9e4d6','#8c715a','#b34e46','#c5a249'], { cruiseSpeed:6.3, eyePatch:'#c65249', throat:'#292a30', bar:'#eee9dc', wattle:'#c65147', ground:'dash', preferred:['ground'], air:.25, flightStyle:'cover' }],
  ['greater-flamingo', 'Greater Flamingo', 'Phoenicopterus roseus', 'Water', 'flamingo', 120, 'Very long pink legs, a kinked bill and scarlet wing coverts.', ['#e5c1b8','#efccc2','#f4d8d0','#d8838a','#ce9b9f','#c38485'], { cruiseSpeed:6.9, tips:'#403a42', ground:'filter', preferred:['wade'], flightStyle:'flamingo', formation:.45, air:.32 }]
];

const regionalSpecies={Asia:asianSpecies,...worldSpecies};
export const continents=Object.keys(regionalSpecies);

export const species = Object.fromEntries(Object.entries(regionalSpecies).flatMap(([continent,definitions]) =>
  definitions.map(([id,name,scientific,habitat,form,length,detail,colors,marks]) => [
    id,{id,name,scientific,continent,habitat,form,length,detail,colors,
      preferred:['tree','wall','ground'],air:.5,...marks,...traits[id]}
  ])));
export const habitats = ['Urban', 'Woodland', 'Sky', 'Water'];

export function filterSpecies({continent,habitat,search=''}) {
  const query=search.trim().toLowerCase();
  return Object.values(species).filter(bird=>(!continent || bird.continent===continent)
    && (!habitat || bird.habitat===habitat)
    && (!query || (bird.name+' '+bird.scientific).toLowerCase().includes(query)));
}

export function worldwideFlock(selected) {
  const order=selected?[selected.continent,...continents.filter(continent=>continent!==selected.continent)]:continents;
  const groups=order.map(continent=>filterSpecies({continent}));
  if (selected) groups[0]=[selected,...groups[0].filter(bird=>bird.id!==selected.id)];
  const roster=[];
  for (let index=0;groups.some(group=>index<group.length);index++) {
    for (const group of groups) if (group[index]) roster.push(group[index]);
  }
  return roster;
}
