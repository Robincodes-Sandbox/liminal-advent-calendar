# Eldritch Advent Calendar (`liminal-advent-calendar`)

A floating advent calendar in a liminal void. Twenty-four doors, an eldritch thing behind each, animated in Three.js WebGPU with screen-space GI, bloom, and procedural WebAudio.

- **Live web app:** [solarise.dev/apps/eldritch-advent-calendar](https://solarise.dev/apps/eldritch-advent-calendar/)
- **Notes & entity docs:** see [CLAUDE.md](CLAUDE.md), [docs/HORROR-CONTRACT.md](docs/HORROR-CONTRACT.md), and [docs/ENTITY-SYSTEM.md](docs/ENTITY-SYSTEM.md)

## Running locally

Plain ES modules with no bundler:

```sh
npm ci
./tools/vendor.sh
```

Then serve `public/` over HTTP(S). URL switches: `?all` (unlock every day regardless of date), `?reset`, `?day=N`, `?tier=low|medium|high|ultra`.

## License

[MIT](LICENSE)
