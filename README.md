# Immutable Registry of Endangered Species Genetic Data

A blockchain-based immutable registry system for storing and managing endangered species genetic data on the Stacks blockchain using Clarity smart contracts.

## Overview

This project provides a secure, transparent, and immutable platform for recording endangered species information and their associated genetic data. The system ensures data integrity, access control, and verifiable records that can be trusted by researchers, conservation organizations, and regulatory bodies worldwide.

## Features

- **Immutable Species Registry**: Register endangered species with comprehensive metadata
- **Genetic Data Storage**: Store genetic information linked to registered species
- **Access Control**: Role-based permissions for data submission and queries
- **Data Verification**: Cryptographic verification of genetic data entries
- **Audit Trail**: Complete transparency of all registry operations
- **Query System**: Public and restricted access queries based on permissions

## Smart Contracts

### 1. species-registry.clar
Core registry contract for managing endangered species records.

**Key Functions:**
- Register new endangered species with metadata
- Update species conservation status
- Query species information
- List all registered species

### 2. genetic-data-storage.clar
Specialized contract for storing and managing genetic data entries.

**Key Functions:**
- Submit genetic data linked to species
- Verify genetic data authenticity
- Query genetic records with access control
- Track data submission history

### 3. access-control.clar
Permission management contract controlling system access.

**Key Functions:**
- Grant and revoke researcher permissions
- Manage administrative roles
- Control data submission rights
- Enforce query restrictions

## Project Structure

```
.
├── contracts/              # Clarity smart contracts
│   ├── species-registry.clar
│   ├── genetic-data-storage.clar
│   └── access-control.clar
├── tests/                  # Contract test suites
│   ├── species-registry.test.ts
│   ├── genetic-data-storage.test.ts
│   └── access-control.test.ts
├── settings/               # Network configuration
│   └── Devnet.toml
├── Clarinet.toml          # Project configuration
├── package.json           # Dependencies
└── README.md              # This file
```

## Prerequisites

- [Clarinet](https://github.com/hirosystems/clarinet) v2.0.0 or higher
- [Node.js](https://nodejs.org/) v18 or higher
- [Git](https://git-scm.com/)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd Immutable-Registry-of-Endangered-Species-Genetic-Data
```

2. Install dependencies:
```bash
npm install
```

## Development

### Running Tests

Run all tests:
```bash
npm test
```

Run tests with coverage and cost reports:
```bash
npm run test:report
```

Watch mode for development:
```bash
npm run test:watch
```

### Contract Validation

Check contract syntax and analysis:
```bash
clarinet check
```

### Local Console

Start an interactive Clarinet console:
```bash
clarinet console
```

## Usage Examples

### Registering a Species

```clarity
(contract-call? .species-registry register-species
  "Panthera tigris"
  "Tiger"
  "Critically Endangered"
  "Large carnivorous cat native to Asia")
```

### Submitting Genetic Data

```clarity
(contract-call? .genetic-data-storage submit-genetic-data
  u1  ;; species-id
  0x1234...  ;; genetic-hash
  "DNA sequence analysis"
  "Lab XYZ")
```

### Querying Species Information

```clarity
(contract-call? .species-registry get-species-info u1)
```

## Security Considerations

- All contracts use Clarity's built-in security features
- Post-conditions enforce critical state changes
- Access control prevents unauthorized data manipulation
- Genetic data hashes ensure data integrity
- No private keys or sensitive data stored on-chain

## Testing Strategy

Each contract includes comprehensive test coverage:
- Unit tests for all public functions
- Edge case testing
- Access control validation
- Error handling verification
- Gas cost optimization checks

## Contributing

This is a blockchain immutability project. All contributions should maintain:
- Clarity best practices
- Comprehensive test coverage
- Clear documentation
- Security-first approach

## License

MIT License

## Contact

For questions or collaboration opportunities, please open an issue in the repository.

---

**Note**: This system is designed for conservation research purposes. Always ensure compliance with relevant data protection and species conservation regulations in your jurisdiction.
