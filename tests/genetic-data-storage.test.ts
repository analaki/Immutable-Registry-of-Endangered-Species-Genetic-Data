import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;

// Data type constants
const DATA_TYPE_DNA_SEQUENCE = "DNA Sequence";
const DATA_TYPE_GENOME_ASSEMBLY = "Genome Assembly";
const DATA_TYPE_PROTEIN_ANALYSIS = "Protein Analysis";
const DATA_TYPE_PHYLOGENETIC = "Phylogenetic Data";
const DATA_TYPE_POPULATION_GENETICS = "Population Genetics";
const DATA_TYPE_OTHER = "Other";

// Conservation status for species
const STATUS_CRITICALLY_ENDANGERED = "Critically Endangered";

describe("Genetic Data Storage Contract Tests", () => {
  
  // Helper function to grant researcher role
  const grantResearcherRole = (researcher: string, institution: string) => {
    return simnet.callPublicFn(
      "access-control",
      "grant-researcher-role",
      [Cl.standardPrincipal(researcher), Cl.stringAscii(institution)],
      deployer
    );
  };

  // Helper function to register a species
  const registerSpecies = (researcher: string) => {
    return simnet.callPublicFn(
      "species-registry",
      "register-species",
      [
        Cl.stringUtf8("Panthera tigris"),
        Cl.stringUtf8("Tiger"),
        Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
        Cl.stringUtf8("Large carnivorous cat native to Asia")
      ],
      researcher
    );
  };

  // Helper function to create a test genetic hash
  const createGeneticHash = (seed: number): Uint8Array => {
    const hash = new Uint8Array(32);
    hash[0] = seed;
    return hash;
  };

  describe("Data Submission", () => {
    it("should allow authorized researcher to submit genetic data", () => {
      grantResearcherRole(wallet1, "Genetics Lab");
      registerSpecies(wallet1);

      const geneticHash = createGeneticHash(1);
      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1), // species-id
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Complete DNA sequence analysis"),
          Cl.stringAscii("Genomics Institute")
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));

      // Verify data was stored
      const { result: dataInfo } = simnet.callReadOnlyFn(
        "genetic-data-storage",
        "get-genetic-data",
        [Cl.uint(1)],
        deployer
      );
      expect(dataInfo).toBeOk(Cl.some(Cl.tuple({
        "species-id": Cl.uint(1),
        "genetic-hash": Cl.buffer(geneticHash),
        "data-type": Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
        "description": Cl.stringUtf8("Complete DNA sequence analysis"),
        "source-lab": Cl.stringAscii("Genomics Institute"),
        "submitted-by": Cl.standardPrincipal(wallet1),
        "submitted-at": Cl.uint(simnet.blockHeight),
        "is-verified": Cl.bool(false),
        "verified-by": Cl.none(),
        "verified-at": Cl.none()
      })));
    });

    it("should fail when unauthorized user tries to submit data", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const geneticHash = createGeneticHash(2);
      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Description"),
          Cl.stringAscii("Lab")
        ],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(300)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when submitting data for non-existent species", () => {
      grantResearcherRole(wallet1, "Lab");

      const geneticHash = createGeneticHash(3);
      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(999), // non-existent species
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Description"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(302)); // ERR-SPECIES-NOT-FOUND
    });

    it("should fail when submitting with invalid data type", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const geneticHash = createGeneticHash(4);
      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(geneticHash),
          Cl.stringAscii("Invalid Type"),
          Cl.stringUtf8("Description"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(304)); // ERR-INVALID-DATA-TYPE
    });

    it("should fail when submitting duplicate genetic hash", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const geneticHash = createGeneticHash(5);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("First submission"),
          Cl.stringAscii("Lab A")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_PROTEIN_ANALYSIS),
          Cl.stringUtf8("Second submission"),
          Cl.stringAscii("Lab B")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(305)); // ERR-DATA-ALREADY-EXISTS
    });

    it("should increment data ID for each submission", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const hash1 = createGeneticHash(6);
      const { result: data1 } = simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash1),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("First data"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );
      expect(data1).toBeOk(Cl.uint(1));

      const hash2 = createGeneticHash(7);
      const { result: data2 } = simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash2),
          Cl.stringAscii(DATA_TYPE_GENOME_ASSEMBLY),
          Cl.stringUtf8("Second data"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );
      expect(data2).toBeOk(Cl.uint(2));
    });

    it("should correctly track species data count", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const hash1 = createGeneticHash(8);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash1),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Data 1"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const hash2 = createGeneticHash(9);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash2),
          Cl.stringAscii(DATA_TYPE_PROTEIN_ANALYSIS),
          Cl.stringUtf8("Data 2"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "genetic-data-storage",
        "get-species-data-count",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.uint(2));
    });
  });

  describe("Data Verification", () => {
    it("should allow admin to verify genetic data", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const geneticHash = createGeneticHash(10);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Data to verify"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "verify-genetic-data",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      // Check verification status
      const { result: isVerified } = simnet.callReadOnlyFn(
        "genetic-data-storage",
        "is-data-verified",
        [Cl.uint(1)],
        deployer
      );
      expect(isVerified).toBeOk(Cl.bool(true));
    });

    it("should fail when non-admin tries to verify data", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const geneticHash = createGeneticHash(11);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Data"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "verify-genetic-data",
        [Cl.uint(1)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(300)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when verifying non-existent data", () => {
      const { result } = simnet.callPublicFn(
        "genetic-data-storage",
        "verify-genetic-data",
        [Cl.uint(999)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(301)); // ERR-GENETIC-DATA-NOT-FOUND
    });
  });

  describe("Query Functions", () => {
    it("should return data ID by genetic hash", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const geneticHash = createGeneticHash(12);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(geneticHash),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Data"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "genetic-data-storage",
        "get-data-id-by-hash",
        [Cl.buffer(geneticHash)],
        deployer
      );
      expect(result).toBeOk(Cl.some(Cl.uint(1)));
    });

    it("should return data entry at specific index", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const hash1 = createGeneticHash(13);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash1),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Data 1"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const hash2 = createGeneticHash(14);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash2),
          Cl.stringAscii(DATA_TYPE_GENOME_ASSEMBLY),
          Cl.stringUtf8("Data 2"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "genetic-data-storage",
        "get-species-data-at-index",
        [Cl.uint(1), Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.some(Cl.uint(2)));
    });

    it("should return correct total data count", () => {
      grantResearcherRole(wallet1, "Lab");
      registerSpecies(wallet1);

      const hash1 = createGeneticHash(15);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash1),
          Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
          Cl.stringUtf8("Data 1"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const hash2 = createGeneticHash(16);
      simnet.callPublicFn(
        "genetic-data-storage",
        "submit-genetic-data",
        [
          Cl.uint(1),
          Cl.buffer(hash2),
          Cl.stringAscii(DATA_TYPE_PROTEIN_ANALYSIS),
          Cl.stringUtf8("Data 2"),
          Cl.stringAscii("Lab")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "genetic-data-storage",
        "get-total-data-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(2));
    });

    it("should return valid data types", () => {
      const { result } = simnet.callReadOnlyFn(
        "genetic-data-storage",
        "get-valid-data-types",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.list([
        Cl.stringAscii(DATA_TYPE_DNA_SEQUENCE),
        Cl.stringAscii(DATA_TYPE_GENOME_ASSEMBLY),
        Cl.stringAscii(DATA_TYPE_PROTEIN_ANALYSIS),
        Cl.stringAscii(DATA_TYPE_PHYLOGENETIC),
        Cl.stringAscii(DATA_TYPE_POPULATION_GENETICS),
        Cl.stringAscii(DATA_TYPE_OTHER)
      ]));
    });
  });
});
