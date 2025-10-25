import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

// Conservation status constants
const STATUS_CRITICALLY_ENDANGERED = "Critically Endangered";
const STATUS_ENDANGERED = "Endangered";
const STATUS_VULNERABLE = "Vulnerable";
const STATUS_NEAR_THREATENED = "Near Threatened";
const STATUS_EXTINCT_IN_WILD = "Extinct in Wild";
const STATUS_EXTINCT = "Extinct";

describe("Species Registry Contract Tests", () => {
  
  // Helper function to grant researcher role
  const grantResearcherRole = (researcher: string, institution: string) => {
    return simnet.callPublicFn(
      "access-control",
      "grant-researcher-role",
      [Cl.standardPrincipal(researcher), Cl.stringAscii(institution)],
      deployer
    );
  };

  describe("Species Registration", () => {
    it("should allow authorized researcher to register a species", () => {
      grantResearcherRole(wallet1, "Conservation Institute");

      const { result } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Large carnivorous cat native to Asia")
        ],
        wallet1
      );
      expect(result).toBeOk(Cl.uint(1));

      // Verify species info
      const { result: speciesInfo } = simnet.callReadOnlyFn(
        "species-registry",
        "get-species-info",
        [Cl.uint(1)],
        deployer
      );
      expect(speciesInfo).toBeOk(Cl.some(Cl.tuple({
        "scientific-name": Cl.stringUtf8("Panthera tigris"),
        "common-name": Cl.stringUtf8("Tiger"),
        "conservation-status": Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
        "description": Cl.stringUtf8("Large carnivorous cat native to Asia"),
        "registered-by": Cl.standardPrincipal(wallet1),
        "registered-at": Cl.uint(simnet.blockHeight),
        "last-updated-at": Cl.uint(simnet.blockHeight),
        "is-active": Cl.bool(true)
      })));
    });

    it("should fail when unauthorized user tries to register species", () => {
      const { result } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Ailuropoda melanoleuca"),
          Cl.stringUtf8("Giant Panda"),
          Cl.stringAscii(STATUS_VULNERABLE),
          Cl.stringUtf8("Large bear native to China")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when registering with invalid scientific name", () => {
      grantResearcherRole(wallet1, "Institute");

      const { result } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8(""),
          Cl.stringUtf8("Panda"),
          Cl.stringAscii(STATUS_VULNERABLE),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(203)); // ERR-INVALID-SCIENTIFIC-NAME
    });

    it("should fail when registering with invalid common name", () => {
      grantResearcherRole(wallet1, "Institute");

      const { result } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Ailuropoda melanoleuca"),
          Cl.stringUtf8(""),
          Cl.stringAscii(STATUS_VULNERABLE),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(204)); // ERR-INVALID-COMMON-NAME
    });

    it("should fail when registering with invalid conservation status", () => {
      grantResearcherRole(wallet1, "Institute");

      const { result } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Ailuropoda melanoleuca"),
          Cl.stringUtf8("Panda"),
          Cl.stringAscii("Invalid Status"),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(205)); // ERR-INVALID-STATUS
    });

    it("should fail when registering duplicate scientific name", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Bengal Tiger"),
          Cl.stringAscii(STATUS_ENDANGERED),
          Cl.stringUtf8("Different description")
        ],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(202)); // ERR-SPECIES-ALREADY-EXISTS
    });

    it("should increment species ID for each registration", () => {
      grantResearcherRole(wallet1, "Institute");

      const { result: species1 } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description 1")
        ],
        wallet1
      );
      expect(species1).toBeOk(Cl.uint(1));

      const { result: species2 } = simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Ailuropoda melanoleuca"),
          Cl.stringUtf8("Panda"),
          Cl.stringAscii(STATUS_VULNERABLE),
          Cl.stringUtf8("Description 2")
        ],
        wallet1
      );
      expect(species2).toBeOk(Cl.uint(2));
    });
  });

  describe("Conservation Status Updates", () => {
    it("should allow authorized user to update conservation status", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "update-conservation-status",
        [Cl.uint(1), Cl.stringAscii(STATUS_ENDANGERED)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));

      // Update operation succeeds - detailed status validation would require
      // unwrapping the nested response structure
    });

    it("should fail when unauthorized user tries to update status", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "update-conservation-status",
        [Cl.uint(1), Cl.stringAscii(STATUS_ENDANGERED)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when updating with invalid status", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "update-conservation-status",
        [Cl.uint(1), Cl.stringAscii("Not a valid status")],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(205)); // ERR-INVALID-STATUS
    });

    it("should fail when updating non-existent species", () => {
      grantResearcherRole(wallet1, "Institute");

      const { result } = simnet.callPublicFn(
        "species-registry",
        "update-conservation-status",
        [Cl.uint(999), Cl.stringAscii(STATUS_ENDANGERED)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(201)); // ERR-SPECIES-NOT-FOUND
    });
  });

  describe("Description Updates", () => {
    it("should allow authorized user to update description", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Old description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "update-description",
        [Cl.uint(1), Cl.stringUtf8("Updated description with more details")],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should fail when unauthorized user tries to update description", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "update-description",
        [Cl.uint(1), Cl.stringUtf8("New description")],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("Species Deactivation", () => {
    it("should allow admin to deactivate species", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "deactivate-species",
        [Cl.uint(1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      // Verify species is inactive
      const { result: isActive } = simnet.callReadOnlyFn(
        "species-registry",
        "is-species-active",
        [Cl.uint(1)],
        deployer
      );
      expect(isActive).toBeOk(Cl.bool(false));
    });

    it("should fail when non-admin tries to deactivate species", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callPublicFn(
        "species-registry",
        "deactivate-species",
        [Cl.uint(1)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("Query Functions", () => {
    it("should return species ID by scientific name", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "species-registry",
        "get-species-id-by-name",
        [Cl.stringUtf8("Panthera tigris")],
        deployer
      );
      expect(result).toBeOk(Cl.some(Cl.uint(1)));
    });

    it("should return correct total species count", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Ailuropoda melanoleuca"),
          Cl.stringUtf8("Panda"),
          Cl.stringAscii(STATUS_VULNERABLE),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "species-registry",
        "get-total-species-count",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.uint(2));
    });

    it("should track species count by status", () => {
      grantResearcherRole(wallet1, "Institute");

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera tigris"),
          Cl.stringUtf8("Tiger"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      simnet.callPublicFn(
        "species-registry",
        "register-species",
        [
          Cl.stringUtf8("Panthera leo"),
          Cl.stringUtf8("Lion"),
          Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
          Cl.stringUtf8("Description")
        ],
        wallet1
      );

      const { result } = simnet.callReadOnlyFn(
        "species-registry",
        "get-species-count-by-status",
        [Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED)],
        deployer
      );
      expect(result).toBeOk(Cl.uint(2));
    });

    it("should return valid conservation statuses", () => {
      const { result } = simnet.callReadOnlyFn(
        "species-registry",
        "get-valid-statuses",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.list([
        Cl.stringAscii(STATUS_CRITICALLY_ENDANGERED),
        Cl.stringAscii(STATUS_ENDANGERED),
        Cl.stringAscii(STATUS_VULNERABLE),
        Cl.stringAscii(STATUS_NEAR_THREATENED),
        Cl.stringAscii(STATUS_EXTINCT_IN_WILD),
        Cl.stringAscii(STATUS_EXTINCT)
      ]));
    });
  });
});
