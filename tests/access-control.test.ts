import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

describe("Access Control Contract Tests", () => {
  
  describe("Contract Initialization", () => {
    it("should initialize deployer as contract owner and admin", () => {
      const { result: isOwner } = simnet.callReadOnlyFn(
        "access-control",
        "is-owner",
        [],
        deployer
      );
      expect(isOwner).toBeOk(Cl.bool(true));

      const { result: isAdmin } = simnet.callReadOnlyFn(
        "access-control",
        "is-admin",
        [],
        deployer
      );
      expect(isAdmin).toBeOk(Cl.bool(true));
    });

    it("should return correct contract owner", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-contract-owner",
        [],
        deployer
      );
      expect(result).toBeOk(Cl.standardPrincipal(deployer));
    });
  });

  describe("Admin Role Management", () => {
    it("should allow contract owner to grant admin role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const { result: checkAdmin } = simnet.callReadOnlyFn(
        "access-control",
        "check-is-admin",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(checkAdmin).toBeOk(Cl.bool(true));
    });

    it("should allow existing admin to grant admin role", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet2)],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should fail when non-admin tries to grant admin role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet2)],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when trying to grant admin role to existing admin", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(101)); // ERR-ALREADY-ADMIN
    });

    it("should allow contract owner to revoke admin role", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const { result: checkAdmin } = simnet.callReadOnlyFn(
        "access-control",
        "check-is-admin",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(checkAdmin).toBeOk(Cl.bool(false));
    });

    it("should fail when non-owner tries to revoke admin role", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-admin-role",
        [Cl.standardPrincipal(wallet1)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when trying to revoke non-admin", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(102)); // ERR-NOT-ADMIN
    });

    it("should fail when trying to revoke own admin role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-admin-role",
        [Cl.standardPrincipal(deployer)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(105)); // ERR-CANNOT-REMOVE-SELF
    });
  });

  describe("Researcher Role Management", () => {
    it("should allow admin to grant researcher role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet1), Cl.stringAscii("Wildlife Institute")],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const { result: checkResearcher } = simnet.callReadOnlyFn(
        "access-control",
        "check-is-researcher",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(checkResearcher).toBeOk(Cl.bool(true));
    });

    it("should allow admin (non-owner) to grant researcher role", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet2), Cl.stringAscii("Marine Biology Lab")],
        wallet1
      );
      expect(result).toBeOk(Cl.bool(true));
    });

    it("should fail when non-admin tries to grant researcher role", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet2), Cl.stringAscii("Research Center")],
        wallet1
      );
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when trying to grant researcher role to existing researcher", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet1), Cl.stringAscii("Lab A")],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet1), Cl.stringAscii("Lab B")],
        deployer
      );
      expect(result).toBeErr(Cl.uint(103)); // ERR-ALREADY-RESEARCHER
    });

    it("should allow admin to revoke researcher role", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet1), Cl.stringAscii("Institute")],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-researcher-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.bool(true));

      const { result: checkResearcher } = simnet.callReadOnlyFn(
        "access-control",
        "check-is-researcher",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(checkResearcher).toBeOk(Cl.bool(false));
    });

    it("should fail when non-admin tries to revoke researcher role", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet1), Cl.stringAscii("Institute")],
        deployer
      );

      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-researcher-role",
        [Cl.standardPrincipal(wallet1)],
        wallet2
      );
      expect(result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when trying to revoke non-researcher", () => {
      const { result } = simnet.callPublicFn(
        "access-control",
        "revoke-researcher-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeErr(Cl.uint(104)); // ERR-NOT-RESEARCHER
    });
  });

  describe("Information Retrieval", () => {
    it("should return admin information", () => {
      simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );

      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-admin-info",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.some(Cl.tuple({
        "is-active": Cl.bool(true),
        "granted-at": Cl.uint(simnet.blockHeight),
        "granted-by": Cl.standardPrincipal(deployer)
      })));
    });

    it("should return none for non-admin", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-admin-info",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.none());
    });

    it("should return researcher information with institution", () => {
      const institution = "Conservation Research Institute";
      simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet1), Cl.stringAscii(institution)],
        deployer
      );

      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-researcher-info",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      
      expect(result).toBeOk(Cl.some(Cl.tuple({
        "is-active": Cl.bool(true),
        "granted-at": Cl.uint(simnet.blockHeight),
        "granted-by": Cl.standardPrincipal(deployer),
        "institution": Cl.stringAscii(institution)
      })));
    });

    it("should return none for non-researcher", () => {
      const { result } = simnet.callReadOnlyFn(
        "access-control",
        "get-researcher-info",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );
      expect(result).toBeOk(Cl.none());
    });
  });

  describe("Role Verification Functions", () => {
    it("should correctly verify admin status", () => {
      const { result: notAdmin } = simnet.callReadOnlyFn(
        "access-control",
        "is-admin",
        [],
        wallet1
      );
      expect(notAdmin).toBeOk(Cl.bool(false));

      simnet.callPublicFn(
        "access-control",
        "grant-admin-role",
        [Cl.standardPrincipal(wallet1)],
        deployer
      );

      const { result: isAdmin } = simnet.callReadOnlyFn(
        "access-control",
        "is-admin",
        [],
        wallet1
      );
      expect(isAdmin).toBeOk(Cl.bool(true));
    });

    it("should correctly verify researcher status", () => {
      const { result: notResearcher } = simnet.callReadOnlyFn(
        "access-control",
        "is-researcher",
        [],
        wallet1
      );
      expect(notResearcher).toBeOk(Cl.bool(false));

      simnet.callPublicFn(
        "access-control",
        "grant-researcher-role",
        [Cl.standardPrincipal(wallet1), Cl.stringAscii("Test Lab")],
        deployer
      );

      const { result: isResearcher } = simnet.callReadOnlyFn(
        "access-control",
        "is-researcher",
        [],
        wallet1
      );
      expect(isResearcher).toBeOk(Cl.bool(true));
    });
  });
});
