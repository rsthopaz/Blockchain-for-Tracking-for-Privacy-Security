// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract AreaCommitV3 {

    struct Area {
        string ownerName;       // 🔥 New: owner (nama, bukan address)
        bytes32 commitment;     // hash dari secret
        string encryptedData;   // hasil enkripsi AES
        bool revealed;
    }

    // setiap wallet (address) bisa punya banyak area
    mapping(address => Area[]) public userAreas;

    event AreaCommitted(address indexed wallet, string ownerName, uint256 index, bytes32 commitment);
    event AreaRevealed(address indexed wallet, string ownerName, uint256 index);

    // ============================================================
    // 🟢 COMMIT AREA
    // menerima:
    // - ownerName (Thopaz, Budi, dsb)
    // - hash(secret)
    // - encryptedData
    // ============================================================
    function commitArea(
        string memory _ownerName,
        bytes32 _commitment,
        string memory _encryptedData
    ) public 
    {
        userAreas[msg.sender].push(Area({
            ownerName: _ownerName,
            commitment: _commitment,
            encryptedData: _encryptedData,
            revealed: false
        }));

        emit AreaCommitted(msg.sender, _ownerName, userAreas[msg.sender].length - 1, _commitment);
    }

    // ============================================================
    // 🟡 REVEAL AREA
    // validasi:
    // - ownerName harus cocok
    // - secret harus cocok
    // ============================================================
    function revealArea(
        uint256 index,
        string memory _ownerName,
        string memory _secret
    ) public 
    {
        Area storage a = userAreas[msg.sender][index];

        require(
            keccak256(abi.encodePacked(a.ownerName)) == keccak256(abi.encodePacked(_ownerName)),
            "Invalid owner name"
        );

        require(
            a.commitment == keccak256(abi.encodePacked(_secret)),
            "Invalid secret"
        );

        a.revealed = true;

        emit AreaRevealed(msg.sender, a.ownerName, index);
    }

    // ============================================================
    // GETTERS
    // ============================================================
    function getAreaCount(address user) public view returns (uint256) {
        return userAreas[user].length;
    }

    function getArea(address user, uint256 index)
        public
        view
        returns (string memory ownerName, bytes32 commitment, string memory encryptedData, bool revealed)
    {
        Area memory a = userAreas[user][index];
        return (a.ownerName, a.commitment, a.encryptedData, a.revealed);
    }
}
