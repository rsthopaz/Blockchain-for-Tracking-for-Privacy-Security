// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract AreaCommitV2 {
    struct Area {
        bytes32 commitment;     // hash dari secret
        string encryptedData;   // hasil enkripsi AES (JSON berisi barang, produser, dll)
        bool revealed;
    }

    mapping(address => Area[]) public userAreas;

    event AreaCommitted(address indexed owner, uint256 index, bytes32 commitment);
    event AreaRevealed(address indexed owner, uint256 index);

    // ✅ Commit area dengan hash dan data terenkripsi
    function commitArea(bytes32 _commitment, string memory _encryptedData) public {
        userAreas[msg.sender].push(Area({
            commitment: _commitment,
            encryptedData: _encryptedData,
            revealed: false
        }));
        emit AreaCommitted(msg.sender, userAreas[msg.sender].length - 1, _commitment);
    }

    // ✅ Reveal area (menandai area telah dibuka)
    function revealArea(uint256 index, string memory _secret) public {
        Area storage a = userAreas[msg.sender][index];
        require(a.commitment == keccak256(abi.encodePacked(_secret)), "Invalid secret");
        a.revealed = true;
        emit AreaRevealed(msg.sender, index);
    }

    // ✅ Ambil total area milik user
    function getAreaCount(address user) public view returns (uint256) {
        return userAreas[user].length;
    }

    // ✅ Ambil data area (hash, encryptedData, revealed)
    function getArea(address user, uint256 index)
        public
        view
        returns (bytes32, string memory, bool)
    {
        Area memory a = userAreas[user][index];
        return (a.commitment, a.encryptedData, a.revealed);
    }
}
