# README GIFs

Each scene is a plain HTML page with a `render(t)` function (t in seconds), so every
frame is exact and nothing real (accounts, files, the live site) is recorded.

- `features.html` – the demo at the top of the README (`docs/images/demo.gif`)
- `install.html` – the install walkthrough (`docs/images/install.gif`)
- `install-android.html` – installing on Firefox for Android (`docs/images/install-android.gif`)

Record and encode (needs Chrome, Node 22+ and ffmpeg):

```
node tools/gifs/record.js tools/gifs/features.html tools/gifs/frames-demo 15
ffmpeg -framerate 15 -i tools/gifs/frames-demo/f%04d.png -vf "split[a][b];[a]palettegen=max_colors=200[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" -loop 0 docs/images/demo.gif

node tools/gifs/record.js tools/gifs/install.html tools/gifs/frames-install 15
ffmpeg -framerate 15 -i tools/gifs/frames-install/f%04d.png -vf "split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" -loop 0 docs/images/install.gif

node tools/gifs/record.js tools/gifs/install-android.html tools/gifs/frames-android 15
ffmpeg -framerate 15 -i tools/gifs/frames-android/f%04d.png -vf "split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" -loop 0 docs/images/install-android.gif
```

`record.js` looks for Chrome at the default Windows path; change `CHROME` at the top if needed.
