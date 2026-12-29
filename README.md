# companion-module-kramer-vp440

[Bitfocus Companion](https://bitfocus.io/companion) module for the Kramer VP-440 presentation switcher/scaler.
Operator instructions are in [companion/HELP.md](companion/HELP.md).

**Status:** tested against a simulator only. Not yet run on a VP-440 or inside Companion.

## Requirements

- Companion 4.3 or later (module API 2.0)
- Version limits checked against the Companion 5.1.5 source, which accepts module API 2.0 to 2.2.
  Keep `@companion-module/base` on `~2.0` unless you mean to drop older Companion releases;
  2.3 is not accepted by 5.1.5.
- Node.js 22.22 or later, with Corepack for Yarn 4

## Development

```sh
corepack enable        # once, provides yarn
yarn install
yarn check             # typecheck, lint, test, build
yarn package           # creates kramer-vp440-<version>.tgz
```

To load it in Companion, either import the `.tgz` on the Modules page, or set the
developer modules path to the folder that **contains** this repository and run `yarn dev`.

### Trying it without hardware

```sh
yarn simulator                      # UDP, 127.0.0.1:50000
yarn simulator tcp 50000 0.0.0.0    # TCP, reachable from other machines
```

Point the connection at the simulator's address. It prints each input and freeze change.

## Protocol

Kramer Protocol 3000, from user manual P/N 2900-300476 Rev 9. Commands end in CR.

| Purpose      | Sent                | Expected reply         |
| ------------ | ------------------- | ---------------------- |
| Handshake    | `#`                 | `~01@ OK`              |
| Select input | `#ROUTE 12,1,<0-5>` | `~01@ROUTE 12,1,<0-5>` |
| Query input  | `#ROUTE? 12,1`      | `~01@ROUTE 12,1,<0-5>` |
| Freeze       | `#VFRZ 1,<0\|1>`    | `~01@VFRZ 1,<0\|1>`    |
| Query freeze | `#VFRZ? 1`          | `~01@VFRZ 1,<0\|1>`    |

Inputs: 0-3 are HDMI 1-4, 4-5 are PC 1-2.

## Check on real hardware

The simulator was written from the manual, so it cannot show where the manual is wrong.

- [ ] UDP on port 50000 gets replies (the manual also mentions TCP in one place)
- [ ] Each of the six inputs selects the matching connector (one manual example numbers them differently)
- [ ] Freeze and unfreeze act on the picture, and `#VFRZ?` reports the state
- [ ] Front panel input and freeze changes show up in Companion
- [ ] Note the audio behaviour during freeze (set on the device's web pages)
- [ ] Pull the network cable and reconnect: status goes to error, then recovers

Error replies (`ERR <code>`) are not described in the VP-440 manual; the module
handles the usual Protocol 3000 forms.

## Releasing

1. Request the `companion-module-kramer-vp440` repository in the
   [Bitfocus Developer Portal](https://developer.bitfocus.io/) and push this code to it.
2. Set `version` in `package.json`, then push a matching `v` tag (for example `v0.1.0`).
3. In the portal: **My Connections**, select the module, **Submit Version**, choose the tag.

See [Releasing your module](https://companion.free/for-developers/module-development/module-lifecycle/releasing-your-module).

## Licence

[MIT](LICENSE)
