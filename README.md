# Workouts

A workout player for the phone, with 3D models you can turn. Paste a plan, and each exercise gets its model; then train with a set and rest timer.

Everything is saved in the browser of the device (local storage). There is no server and no account.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests and `npm run build` makes the site in `dist/`. Every push to `main` puts it on GitHub Pages; choose **Settings → Pages → Source → GitHub Actions** once.

## How it is made

- [React](https://react.dev), [React Router](https://reactrouter.com), [Vite](https://vite.dev), TypeScript
- [shadcn/ui](https://ui.shadcn.com) and [Tailwind CSS](https://tailwindcss.com); the components are in `src/components/ui`
- [Zustand](https://zustand.docs.pmnd.rs) keeps the data in local storage
- [TalktoFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises) for the player and its 684 exercises. It is not on npm, so `package.json` points at a commit on GitHub, and the build copies its data folder

To update TalktoFit, put a newer commit in the address in `package.json`, run `npm install`, and then `npm run thumbs` to draw pictures of new exercises.

## Workouts as text

Share and backup use text that can also be written by hand. Import reads this, and most lists from notes and chatbots:

```
# My plan
## Day 1: Back
Warm-up
- Cat-cow | 1 set | rest 15 s
Main
- Lat pulldown | 3 sets | rest 60 s | target: 40 kg × 10 | [lat-pulldown] | note: Slow
```

The part in brackets is the id of a TalktoFit exercise. Without one, the app looks for the best match.

## Licences

The 3D player, bodies and movements are by TalktoFit, the gym machines by [gym3d](https://github.com/devteamdrew/gym3d), both MIT. Their licence texts are in the models folder of the build.
