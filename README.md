# Pixel art asteroid generator

A tool I used to generate pixel art animations for my game [SpaceDeck](https://store.steampowered.com/app/4755570/SpaceDeck/).

It uses simple procedural generation to deform the sphere into asteroids and then applies [this post processing effect](https://threejs.org/examples/webgl_postprocessing_pixel.html) to convert them to pixel art. Output is a sprite-sheet, which I then use directly in my game.

https://github.com/user-attachments/assets/25b7d30f-bb33-4b6a-b47d-897a2b0acbd2

I used this app to test AI code generation. The 90% of the code is generated using AI. It took me around an hour to get to the first fully working version. After that I iterated and changed things after seeing how they look in my game.

Please note that outputs are not AI generated, only the code. Images are purely procedural.

## Notes

- Your last settings are saved in the browser (localStorage).
- PNG spritesheet has 1px padding around each frame

## Setup

- Install node v26.7.0 (see `.nvmrc`)
- Install dependencies `npm install`
- Run local server `npm start`
- Open http://localhost:5173

## Links

3d to pixel rendering.

- https://threejs.org/examples/webgl_postprocessing_pixel.html
- https://github.com/KodyJKing/hello-threejs?tab=readme-ov-file
- https://www.youtube.com/watch?v=jFevm02NJ5M
- https://imgur.com/gallery/creating-pixel-art-scene-realtime-3d-qwhbHQq
- https://imgur.com/user/t3ssel8r
- https://github.com/CBerry22/3d-Pixel-Art-In-Godot-4?tab=readme-ov-file
- https://www.youtube.com/watch?v=WBoApONC7bM
- https://www.davidhol.land/articles/3d-pixel-art-rendering/
