export const QUALITY = { // mp: megapixels shown, k: share of that drawn each frame (the rest is rebuilt from earlier frames)
  low: { name: 'low', bounce: 0, mp: .75, k: .7, px: .8, shadow: 1024, shadowR: 60, treeR: 58, treeR0: 11, treeR1: 24, treeN: 80, grass: 14000, grassR: 34, cube: 384, shad: 3, bloom: true, traffic: 48, walkers: 102, crowdR: 80, people: 512, loop: 9, herd: .5 },
  medium: { name: 'medium', bounce: 1, mp: 1.6, k: .66, px: 1, shadow: 2048, shadowR: 75, treeR: 86, treeR0: 15, treeR1: 38, treeN: 190, grass: 42000, grassR: 46, cube: 768, shad: 2, bloom: true, traffic: 96, walkers: 190, crowdR: 115, people: 1024, loop: 14, herd: .8 },
  high: { name: 'high', bounce: 2, mp: 2.4, k: .66, px: 1.5, shadow: 2560, shadowR: 90, treeR: 108, treeR0: 21, treeR1: 48, treeN: 290, grass: 76000, grassR: 58, cube: 1024, shad: 2, bloom: true, traffic: 130, walkers: 288, crowdR: 150, people: 1024, loop: 18, herd: 1 },
};
