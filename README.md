# Metamask

## Akun
Sebelum menjalankan program pastikan sudah mendownload & install extension Metamask dari google chrome

<img width="1344" height="642" alt="Screenshot 2025-12-12 194200" src="https://github.com/user-attachments/assets/3921114a-82d8-49ab-b190-7db8ac421f9d" />

Setelah selesai silahkan membuat akun wallet bisa melalui akun google atau membuat sendiri

<img width="404" height="591" alt="Screenshot 2025-12-12 194137" src="https://github.com/user-attachments/assets/62d68bc7-162f-4868-9eb9-f694fcd7442a" />

Di sini kita menggunakan jaringan testnet sepolia, dan untuk melakukan transaksi diperlukan faucet atau uang sementara untuk pembuatan transaksinya

<img width="1365" height="721" alt="Screenshot 2025-12-12 200204" src="https://github.com/user-attachments/assets/7e8b35da-4ac3-4ee4-8e16-0220e45678ce" />

Masukkan alamat akun atau addres pada input dan juga pilih ```Ethereum Sepolia```

## Private Key

<img width="390" height="582" alt="Screenshot 2025-12-12 210339" src="https://github.com/user-attachments/assets/67e1d051-edc2-4cb0-a32c-be506e30d267" />

Silahkan masuk ke private key dan lihat kode pada key tersebut. Key ini kita pakai untuk di ```.env``` nantinya

# Branch

## Main
Pada folder main folder yang utama digunakan adalah ```frontend2```. Di sini menggunakan NextJs oleh karena itu setelah clone wajib menjalankan ```npm run install``` baik di folder ```frontend2``` atau di root. Setelah selesai compile smart contract dengan bash ```npx hardhat compile```. Jika ada beberapa depedency yang terlewat, bisa langsung run dari error yang ditampilkan.

### .env

<img width="741" height="133" alt="Screenshot 2025-12-12 210441" src="https://github.com/user-attachments/assets/6f4d6cc5-d73d-4c19-948c-1704fcf6133e" />

Ganti ```PRIVATE_KEY=..``` dengan private pada Metamask

## Backend
Folder ini untuk mengatur database pada MongoDB, maka dari itu pastikan mempunyai *MongoDB Compass* untuk mempermudah penggunaan. Pada file ```server.js``` sudah terdapat konfigurasi database jadi silahkan run saja.

### Alur run
Jalankan backend terlebih dulu

```node server.js```

Setelah itu pindah folder dan jalankan frontendnya

```npm run dev```

# Sample Hardhat 3 Beta Project (`mocha` and `ethers`)

This project showcases a Hardhat 3 Beta project using `mocha` for tests and the `ethers` library for Ethereum interactions.

To learn more about the Hardhat 3 Beta, please visit the [Getting Started guide](https://hardhat.org/docs/getting-started#getting-started-with-hardhat-3). To share your feedback, join our [Hardhat 3 Beta](https://hardhat.org/hardhat3-beta-telegram-group) Telegram group or [open an issue](https://github.com/NomicFoundation/hardhat/issues/new) in our GitHub issue tracker.

## Project Overview

This example project includes:

- A simple Hardhat configuration file.
- Foundry-compatible Solidity unit tests.
- TypeScript integration tests using `mocha` and ethers.js
- Examples demonstrating how to connect to different types of networks, including locally simulating OP mainnet.

## Usage

### Running Tests

To run all the tests in the project, execute the following command:

```shell
npx hardhat test
```

You can also selectively run the Solidity or `mocha` tests:

```shell
npx hardhat test solidity
npx hardhat test mocha
```

### Make a deployment to Sepolia

This project includes an example Ignition module to deploy the contract. You can deploy this module to a locally simulated chain or to Sepolia.

To run the deployment to a local chain:

```shell
npx hardhat ignition deploy ignition/modules/Counter.ts
```

To run the deployment to Sepolia, you need an account with funds to send the transaction. The provided Hardhat configuration includes a Configuration Variable called `SEPOLIA_PRIVATE_KEY`, which you can use to set the private key of the account you want to use.

You can set the `SEPOLIA_PRIVATE_KEY` variable using the `hardhat-keystore` plugin or by setting it as an environment variable.

To set the `SEPOLIA_PRIVATE_KEY` config variable using `hardhat-keystore`:

```shell
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

After setting the variable, you can run the deployment with the Sepolia network:

```shell
npx hardhat ignition deploy --network sepolia ignition/modules/Counter.ts
```
