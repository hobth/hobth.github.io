# hobth

Ethereum unit converter, gas fee sum and address checksum check.

**Use it: https://hobth.github.io**

- Converts between wei, gwei and ether exactly, using BigInt
- Multiplies the gas used and gas price you enter to give a fee
- Checks the EIP-55 checksum of an address with its own Keccak-256
- Clears input shaped like a private key or recovery phrase, and warns you
- Has no dependencies, tracking, wallet connection or network requests

Never paste a private key or recovery phrase into any website, including this one.

## Limits

- It has no live gas prices. The starting numbers are examples.
- The fee leaves out extra charges that some layer 2 networks add.
- A matching checksum means an address was probably copied correctly. It says nothing about who owns it.
- Transaction hashes are as long as private keys, so they are cleared too.
- ENS names are not looked up.

## Develop

```sh
npm test     # needs Node 20 or later
npm start    # http://localhost:8000
```

`core.js` has no DOM code. The tests cover the published EIP-55 vectors, known Keccak-256 vectors, and a comparison of the same sponge against Node's SHA3-256.

Not affiliated with the Ethereum Foundation.

## License

MIT
