# Sai Kiran — Portfolio

Static portfolio site deployed on Vercel (auto-deploys on every push to `main`).

## Structure

```
public/
  index.html      Portfolio (single compiled page)
  videos/         Preview clip (.mp4) + poster (.webp) for each project card
  roofing/        Summit Ridge Roofing: demo lead-generation site (static build)
  tree/           Greenline Tree Co.: demo lead-generation site (static build)
  waddle/         waddle: 3D ice cream concept brand site (static build)
  pfft/           pfft: 3D canned soda concept brand site (static build)
  hairpin/        Hairpin: 3D bicycle concept brand site (static build)
  halden/         Halden Gym: concept gym site with live 3D (static, loads Three.js, GSAP and Lenis from jsDelivr)
```

`vercel.json` serves `public/` as-is: no build step.

## Notes

- The roofing and tree demos here are static builds. Their quote form and AI chat need the serverless backend
  (Resend + Anthropic keys) from each project's own source to actually send leads; here they show the
  "call us" fallback. The roofing storm check reads public NWS data directly from the browser.
- Other project cards link to their hosted demos.
- The previous "A room for my ideas" 3D site is in this repo's Git history (commit `c3cf9f2` and earlier).

## Run locally

```bash
npm start   # serves public/ on http://localhost:8080
```
