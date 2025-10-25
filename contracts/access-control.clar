;; Title: Access Control Contract
;; Description: Manages role-based access control for the endangered species genetic data registry
;; Version: 1.0.0

;; ============================================
;; Constants
;; ============================================

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-ALREADY-ADMIN (err u101))
(define-constant ERR-NOT-ADMIN (err u102))
(define-constant ERR-ALREADY-RESEARCHER (err u103))
(define-constant ERR-NOT-RESEARCHER (err u104))
(define-constant ERR-CANNOT-REMOVE-SELF (err u105))
(define-constant ERR-INVALID-PRINCIPAL (err u106))

;; Role identifiers
(define-constant ROLE-ADMIN "admin")
(define-constant ROLE-RESEARCHER "researcher")

;; ============================================
;; Data Variables
;; ============================================

;; Contract owner - the deployer has ultimate authority
(define-data-var contract-owner principal tx-sender)

;; ============================================
;; Data Maps
;; ============================================

;; Map to track administrator roles
;; Admins can grant/revoke researcher permissions
(define-map admins
  principal
  {
    is-active: bool,
    granted-at: uint,
    granted-by: principal
  }
)

;; Map to track researcher roles
;; Researchers can submit genetic data and register species
(define-map researchers
  principal
  {
    is-active: bool,
    granted-at: uint,
    granted-by: principal,
    institution: (string-ascii 100)
  }
)

;; ============================================
;; Private Functions
;; ============================================

;; Check if caller is the contract owner
(define-private (is-contract-owner)
  (is-eq tx-sender (var-get contract-owner))
)

;; Check if a principal is an active admin
(define-private (is-admin-principal (user principal))
  (match (map-get? admins user)
    admin-data (get is-active admin-data)
    false
  )
)

;; Check if a principal is an active researcher
(define-private (is-researcher-principal (user principal))
  (match (map-get? researchers user)
    researcher-data (get is-active researcher-data)
    false
  )
)

;; ============================================
;; Public Functions - Admin Management
;; ============================================

;; Grant admin role to a principal
;; Can only be called by contract owner or existing admin
(define-public (grant-admin-role (new-admin principal))
  (begin
    ;; Validate caller has authority
    (asserts! (or (is-contract-owner) (is-admin-principal tx-sender)) ERR-NOT-AUTHORIZED)
    ;; Validate new-admin is not already an admin
    (asserts! (not (is-admin-principal new-admin)) ERR-ALREADY-ADMIN)
    ;; Validate principal is not zero address
    (asserts! (not (is-eq new-admin (as-contract tx-sender))) ERR-INVALID-PRINCIPAL)
    
    ;; Grant admin role
    (ok (map-set admins new-admin {
      is-active: true,
      granted-at: stacks-block-height,
      granted-by: tx-sender
    }))
  )
)

;; Revoke admin role from a principal
;; Can only be called by contract owner
(define-public (revoke-admin-role (admin-to-revoke principal))
  (begin
    ;; Only contract owner can revoke admin roles
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    ;; Cannot revoke own role
    (asserts! (not (is-eq admin-to-revoke tx-sender)) ERR-CANNOT-REMOVE-SELF)
    ;; Validate target is actually an admin
    (asserts! (is-admin-principal admin-to-revoke) ERR-NOT-ADMIN)
    
    ;; Revoke admin role
    (ok (map-set admins admin-to-revoke {
      is-active: false,
      granted-at: stacks-block-height,
      granted-by: tx-sender
    }))
  )
)

;; ============================================
;; Public Functions - Researcher Management
;; ============================================

;; Grant researcher role to a principal
;; Can be called by contract owner or admin
(define-public (grant-researcher-role (new-researcher principal) (institution (string-ascii 100)))
  (begin
    ;; Validate caller has authority
    (asserts! (or (is-contract-owner) (is-admin-principal tx-sender)) ERR-NOT-AUTHORIZED)
    ;; Validate new-researcher is not already a researcher
    (asserts! (not (is-researcher-principal new-researcher)) ERR-ALREADY-RESEARCHER)
    ;; Validate principal is not zero address
    (asserts! (not (is-eq new-researcher (as-contract tx-sender))) ERR-INVALID-PRINCIPAL)
    
    ;; Grant researcher role
    (ok (map-set researchers new-researcher {
      is-active: true,
      granted-at: stacks-block-height,
      granted-by: tx-sender,
      institution: institution
    }))
  )
)

;; Revoke researcher role from a principal
;; Can be called by contract owner or admin
(define-public (revoke-researcher-role (researcher-to-revoke principal))
  (begin
    ;; Validate caller has authority
    (asserts! (or (is-contract-owner) (is-admin-principal tx-sender)) ERR-NOT-AUTHORIZED)
    ;; Validate target is actually a researcher
    (asserts! (is-researcher-principal researcher-to-revoke) ERR-NOT-RESEARCHER)
    
    ;; Revoke researcher role
    (ok (map-set researchers researcher-to-revoke {
      is-active: false,
      granted-at: stacks-block-height,
      granted-by: tx-sender,
      institution: ""
    }))
  )
)

;; ============================================
;; Public Functions - Role Verification
;; ============================================

;; Check if caller is an admin
(define-read-only (is-admin)
  (ok (is-admin-principal tx-sender))
)

;; Check if a specific principal is an admin
(define-read-only (check-is-admin (user principal))
  (ok (is-admin-principal user))
)

;; Check if caller is a researcher
(define-read-only (is-researcher)
  (ok (is-researcher-principal tx-sender))
)

;; Check if a specific principal is a researcher
(define-read-only (check-is-researcher (user principal))
  (ok (is-researcher-principal user))
)

;; Check if caller is contract owner
(define-read-only (is-owner)
  (ok (is-contract-owner))
)

;; Get contract owner address
(define-read-only (get-contract-owner)
  (ok (var-get contract-owner))
)

;; ============================================
;; Public Functions - Information Retrieval
;; ============================================

;; Get admin information
(define-read-only (get-admin-info (admin principal))
  (ok (map-get? admins admin))
)

;; Get researcher information
(define-read-only (get-researcher-info (researcher principal))
  (ok (map-get? researchers researcher))
)

;; ============================================
;; Initialization
;; ============================================

;; Initialize contract owner as first admin
(map-set admins tx-sender {
  is-active: true,
  granted-at: stacks-block-height,
  granted-by: tx-sender
})

;; title: access-control
;; version:
;; summary:
;; description:

;; traits
;;

;; token definitions
;;

;; constants
;;

;; data vars
;;

;; data maps
;;

;; public functions
;;

;; read only functions
;;

;; private functions
;;

