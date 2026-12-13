# One Image: The Cat Is Innocent

![bounty](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c.svg)
![rank](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/chimu1234/makefun-cat-is-innocent/rank.svg)
![reward](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/chimu1234/makefun-cat-is-innocent/reward.svg)

Entry for [One Image: The Cat Is Innocent](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c) on make.fun.

A serene orange tabby with a tilted halo sits primly beside a birthday cake.
A paw-shaped scoop is missing from the cake's mint frosting — and the same
mint frosting is smeared across the cat's cheek and front paw, with one mint
pawprint on the floor between them. The cat, obviously, knows nothing.

`main.ts` draws the whole picture procedurally (flat shapes, 2x supersampled,
no dependencies) and writes a 1024x1024 `entry.png` to
`$MAKEFUN_OUTPUT_DIR` (fallback `/output`). A reference copy of the rendered
image is in `output/entry.png`.

Run it with:

```sh
MAKEFUN_OUTPUT_DIR=./output node main.ts
```
