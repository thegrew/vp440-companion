## Kramer VP-440

Selects inputs and freezes the output of a Kramer VP-440 presentation switcher/scaler over the network.

### Setup

1. Connect the VP-440 **Ethernet** port to the same network as Companion.
2. Enter the device IP address. The factory default is `192.168.1.39` (subnet mask `255.255.0.0`).
3. Leave the port at `50000` and the protocol at **UDP** unless your device has been set up differently.

This module does not use the RS-232 port.

The VP-440 accepts a limited number of network clients at once (the manual quotes 4).

### Actions

- **Select input**: HDMI 1 to 4, PC 1, PC 2
- **Freeze output**: Toggle, On or Off
- **Refresh status**: asks the device for its current input and freeze state

### Feedbacks

- **Input is selected**
- **Output is frozen**

### Variables

- `input_name`: the selected input
- `freeze`: `On`, `Off` or `Unknown`

### Behaviour to know about

- Button colours change only after the VP-440 confirms the change.
- Changes made on the front panel appear at the next status poll.
- If the device stops answering, the connection shows an error, the variables read `Unknown` and the feedbacks turn off. An unlit FREEZE button then does **not** mean the output is live.
- Toggle freezes the output if the current state is unknown.
