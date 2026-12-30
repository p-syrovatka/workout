# workout

A workout player with rotatable 3D models: choose a workout, go to the previous or next exercise, start and stop sets, with a rest timer.

The site is plain files in `docs/`. Run it with `npm run dev` and open http://localhost:8080.

## Add a workout

Add a plan or a day to `docs/workouts.json`. Each day needs its own `id`. In an exercise:

- `name` is what the page shows
- `clip` is an exercise id from the [TalktoFit gallery](https://cihataykas.github.io/talktofit-3d-exercises/) (the part of the link after `#` and before `/`); leave it out if there is no match
- `steps` is an optional id from [Open Exercises 3D](https://yupipi93.github.io/open-exercises-3d/docs/)
- `note`, `sets` and `rest` (seconds) are optional

Then copy the 3D files the workouts need:

```bash
npm install
git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises /tmp/ttf
npm run sync -- /tmp/ttf
```

For the small pictures in the lists, keep `npm run dev` running and run `npm run thumbs` (needs Playwright). A day's `cover` is the clip shown on its card.

## Privacy

GitHub Pages sites on personal accounts are public, even from a private repository. Do not turn Pages on if only you should see this.

## Credits

3D player, bodies and movements: [TalktoFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises) at `8fc05f3660`. Machines: [gym3d](https://github.com/devteamdrew/gym3d). Rendering: [three.js](https://threejs.org). All MIT; the licences are in `docs/vendor` and `docs/data/equipment`.
