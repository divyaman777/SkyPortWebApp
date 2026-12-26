/**
 * Landing places whose ground has been measured from orbit in enough detail to
 * stand on. `craft` are ids from solar/landed-facts.json; the first one is the
 * middle of the view. `terrain` names the height map and photos.
 *
 *   seenAt     metres east and north of the published place to where the photo shows
 *              the craft with its shadow, read off by eye. Yutu itself is too small
 *              to see: it is moved along with its lander.
 *   atLanding  where the craft came down; no map this fine shows where it drove to
 */

export const LANDING_SITES = [
  { id: 'apollo-11', name: 'Apollo 11, Sea of Tranquility', craft: ['apollo-11-lm'], terrain: { lroc: 'APOLLO11' } },
  { id: 'apollo-12', name: 'Apollo 12, Ocean of Storms', craft: ['apollo-12-lm', 'surveyor-3'], seenAt: { 'apollo-12-lm': [-2.5, 0] }, terrain: { lroc: 'APOLLO12' } },
  { id: 'apollo-14', name: 'Apollo 14, Fra Mauro', craft: ['apollo-14-lm'], terrain: { lroc: 'APOLLO14' } },
  { id: 'apollo-15', name: 'Apollo 15, Hadley Rille', craft: ['apollo-15-lm', 'lrv-apollo-15'], terrain: { lroc: 'APOLLO15' } },
  { id: 'apollo-16', name: 'Apollo 16, Descartes Highlands', craft: ['apollo-16-lm', 'lrv-apollo-16'], seenAt: { 'apollo-16-lm': [-4.5, 1] }, terrain: { lroc: 'APOLLO16' } },
  { id: 'apollo-17', name: 'Apollo 17, Taurus-Littrow', craft: ['apollo-17-lm', 'lrv-apollo-17'], seenAt: { 'apollo-17-lm': [-5, 3.5], 'lrv-apollo-17': [-1, 4] }, terrain: { lroc: 'APOLLO17' } },
  { id: 'surveyor-7', name: 'Surveyor 7, Tycho', craft: ['surveyor-7'], terrain: { lroc: 'SURVEYOR7' } },
  { id: 'luna-16', name: 'Luna 16, Sea of Fertility', craft: ['luna-16'], terrain: { lroc: 'LUNA16' } },
  { id: 'luna-20', name: 'Luna 20, Apollonius Highlands', craft: ['luna-20'], seenAt: { 'luna-20': [2.5, -3] }, terrain: { lroc: 'LUNA20' } },
  { id: 'luna-24', name: 'Luna 24, Sea of Crises', craft: ['luna-24'], seenAt: { 'luna-24': [4.5, -0.5] }, terrain: { lroc: 'LUNA24' } },
  { id: 'lunokhod-2', name: 'Lunokhod 2, Le Monnier', craft: ['lunokhod-2'], seenAt: { 'lunokhod-2': [-10, 5] }, terrain: { lroc: 'LUNOKHOD2' } },
  { id: 'change-3', name: 'Chang’e 3, Sea of Rains', craft: ['change-3', 'yutu'], seenAt: { 'change-3': [8.5, -11.5], yutu: [8.5, -11.5] }, terrain: { lroc: 'CHANGE3' } },
  { id: 'change-4', name: 'Chang’e 4, Von Kármán', craft: ['change-4', 'yutu-2'], seenAt: { 'change-4': [-3.5, 3] }, terrain: { lroc: 'CHANGE4' } },
  { id: 'change-5', name: 'Chang’e 5, Ocean of Storms', craft: ['change-5'], seenAt: { 'change-5': [1.5, -1] }, terrain: { lroc: 'CHANGE501' } },
  { id: 'change-6', name: 'Chang’e 6, Apollo basin', craft: ['change-6', 'jinchan'], seenAt: { 'change-6': [1.5, 1.5], jinchan: [1.5, 1.5] }, terrain: { lroc: 'CHANGE6' } },
  { id: 'chandrayaan-3', name: 'Chandrayaan-3, Shiv Shakti Point', craft: ['vikram-chandrayaan-3', 'pragyan-chandrayaan-3'], terrain: { lroc: 'VIKRAMSITE1' } },

  { id: 'viking-1', name: 'Viking 1, Chryse Planitia', craft: ['viking-1'],
    terrain: { hirise: { pair: 'PSP_001521_2025_PSP_001719_2025', heights: 'DTEEC_001521_2025_001719_2025_U01', photos: ['PSP_001719_2025', 'PSP_001521_2025'] } } },
  { id: 'spirit', name: 'Spirit, Columbia Hills', craft: ['spirit'],
    terrain: { hirise: { pair: 'PSP_001513_1655_PSP_001777_1650', heights: 'DTEEC_001513_1655_001777_1650_U01', photos: ['PSP_001513_1655', 'PSP_001777_1650'] } } },
  { id: 'opportunity', name: 'Opportunity, Perseverance Valley', craft: ['opportunity'],
    terrain: { hirise: { pair: 'ESP_018701_1775_ESP_018846_1775', heights: 'DTEEC_018701_1775_018846_1775_U01', photos: ['ESP_036753_1775', 'ESP_018701_1775', 'ESP_018846_1775'] } } },
  { id: 'phoenix', name: 'Phoenix, Vastitas Borealis', craft: ['phoenix'], seenAt: { phoenix: [-17, -58.6] },
    terrain: { hirise: { pair: 'PSP_008591_2485_PSP_008644_2485', heights: 'DTEPC_008591_2485_008644_2485_U01', photos: ['PSP_008591_2485', 'PSP_008644_2485'] } } },
  { id: 'curiosity', name: 'Curiosity, Mount Sharp', craft: ['curiosity'],
    terrain: { hirise: { pair: 'ESP_019698_1750_ESP_019988_1750', heights: 'DTEEC_019698_1750_019988_1750_U01', photos: ['ESP_019698_1750', 'ESP_019988_1750'] } } },
  { id: 'insight', name: 'InSight, Elysium Planitia', craft: ['insight'],
    terrain: { hirise: { pair: 'ESP_037262_1845_ESP_036761_1845', heights: 'DTEEC_037262_1845_036761_1845_U01', photos: ['ESP_036761_1845', 'ESP_037262_1845'] } } },
  { id: 'perseverance', name: 'Perseverance’s landing, Jezero crater', craft: ['perseverance'], atLanding: true,
    terrain: { hirise: { pair: 'ESP_045994_1985_ESP_046060_1985', heights: 'DTEEC_045994_1985_046060_1985_U01', photos: ['ESP_045994_1985', 'ESP_046060_1985'] } } },
  { id: 'zhurong', name: 'Zhurong, Utopia Planitia', craft: ['zhurong', 'tianwen-1-lander'],
    terrain: { hirise: { pair: 'ESP_069665_2055_ESP_069731_2055', heights: 'DTEEC_069665_2055_069731_2055_A01', photos: ['ESP_069665_2055', 'ESP_069731_2055'] } } },
];
