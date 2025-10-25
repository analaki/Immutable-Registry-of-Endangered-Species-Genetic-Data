;; Title: Species Registry Contract
;; Description: Core registry contract for managing endangered species records
;; Version: 1.0.0

;; ============================================
;; Constants
;; ============================================

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-SPECIES-NOT-FOUND (err u201))
(define-constant ERR-SPECIES-ALREADY-EXISTS (err u202))
(define-constant ERR-INVALID-SCIENTIFIC-NAME (err u203))
(define-constant ERR-INVALID-COMMON-NAME (err u204))
(define-constant ERR-INVALID-STATUS (err u205))

;; Conservation status constants
(define-constant STATUS-CRITICALLY-ENDANGERED "Critically Endangered")
(define-constant STATUS-ENDANGERED "Endangered")
(define-constant STATUS-VULNERABLE "Vulnerable")
(define-constant STATUS-NEAR-THREATENED "Near Threatened")
(define-constant STATUS-EXTINCT-IN-WILD "Extinct in Wild")
(define-constant STATUS-EXTINCT "Extinct")

;; ============================================
;; Data Variables
;; ============================================

;; Counter for species IDs
(define-data-var next-species-id uint u1)

;; Reference to access control contract
(define-data-var access-control-contract principal tx-sender)

;; ============================================
;; Data Maps
;; ============================================

;; Main species registry map
(define-map species
  uint
  {
    scientific-name: (string-utf8 200),
    common-name: (string-utf8 100),
    conservation-status: (string-ascii 50),
    description: (string-utf8 500),
    registered-by: principal,
    registered-at: uint,
    last-updated-at: uint,
    is-active: bool
  }
)

;; Map scientific names to species IDs (for uniqueness check)
(define-map scientific-name-to-id
  (string-utf8 200)
  uint
)

;; Track species count by status
(define-map species-count-by-status
  (string-ascii 50)
  uint
)

;; ============================================
;; Private Functions
;; ============================================

;; Check if caller is authorized (admin or researcher)
(define-private (is-authorized)
  (let
    (
      (access-control (var-get access-control-contract))
    )
    (or
      (unwrap! (contract-call? .access-control check-is-admin tx-sender) false)
      (unwrap! (contract-call? .access-control check-is-researcher tx-sender) false)
    )
  )
)

;; Validate conservation status
(define-private (is-valid-status (status (string-ascii 50)))
  (or
    (is-eq status STATUS-CRITICALLY-ENDANGERED)
    (or
      (is-eq status STATUS-ENDANGERED)
      (or
        (is-eq status STATUS-VULNERABLE)
        (or
          (is-eq status STATUS-NEAR-THREATENED)
          (or
            (is-eq status STATUS-EXTINCT-IN-WILD)
            (is-eq status STATUS-EXTINCT)
          )
        )
      )
    )
  )
)

;; Increment species count for a status
(define-private (increment-status-count (status (string-ascii 50)))
  (let
    (
      (current-count (default-to u0 (map-get? species-count-by-status status)))
    )
    (map-set species-count-by-status status (+ current-count u1))
  )
)

;; Decrement species count for a status
(define-private (decrement-status-count (status (string-ascii 50)))
  (let
    (
      (current-count (default-to u0 (map-get? species-count-by-status status)))
    )
    (if (> current-count u0)
      (map-set species-count-by-status status (- current-count u1))
      true
    )
  )
)

;; ============================================
;; Public Functions - Species Management
;; ============================================

;; Register a new endangered species
(define-public (register-species
    (scientific-name (string-utf8 200))
    (common-name (string-utf8 100))
    (conservation-status (string-ascii 50))
    (description (string-utf8 500))
  )
  (let
    (
      (species-id (var-get next-species-id))
    )
    ;; Validate authorization
    (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
    
    ;; Validate inputs
    (asserts! (> (len scientific-name) u0) ERR-INVALID-SCIENTIFIC-NAME)
    (asserts! (> (len common-name) u0) ERR-INVALID-COMMON-NAME)
    (asserts! (is-valid-status conservation-status) ERR-INVALID-STATUS)
    
    ;; Check if scientific name already exists
    (asserts! (is-none (map-get? scientific-name-to-id scientific-name)) ERR-SPECIES-ALREADY-EXISTS)
    
    ;; Register species
    (map-set species species-id {
      scientific-name: scientific-name,
      common-name: common-name,
      conservation-status: conservation-status,
      description: description,
      registered-by: tx-sender,
      registered-at: stacks-block-height,
      last-updated-at: stacks-block-height,
      is-active: true
    })
    
    ;; Map scientific name to ID
    (map-set scientific-name-to-id scientific-name species-id)
    
    ;; Update status count
    (increment-status-count conservation-status)
    
    ;; Increment species ID counter
    (var-set next-species-id (+ species-id u1))
    
    ;; Return species ID
    (ok species-id)
  )
)

;; Update conservation status of a species
(define-public (update-conservation-status
    (species-id uint)
    (new-status (string-ascii 50))
  )
  (let
    (
      (species-data (unwrap! (map-get? species species-id) ERR-SPECIES-NOT-FOUND))
      (old-status (get conservation-status species-data))
    )
    ;; Validate authorization
    (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
    
    ;; Validate status
    (asserts! (is-valid-status new-status) ERR-INVALID-STATUS)
    
    ;; Check if species is active
    (asserts! (get is-active species-data) ERR-SPECIES-NOT-FOUND)
    
    ;; Update species data
    (map-set species species-id (merge species-data {
      conservation-status: new-status,
      last-updated-at: stacks-block-height
    }))
    
    ;; Update status counts
    (decrement-status-count old-status)
    (increment-status-count new-status)
    
    (ok true)
  )
)

;; Update species description
(define-public (update-description
    (species-id uint)
    (new-description (string-utf8 500))
  )
  (let
    (
      (species-data (unwrap! (map-get? species species-id) ERR-SPECIES-NOT-FOUND))
    )
    ;; Validate authorization
    (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
    
    ;; Check if species is active
    (asserts! (get is-active species-data) ERR-SPECIES-NOT-FOUND)
    
    ;; Update description
    (map-set species species-id (merge species-data {
      description: new-description,
      last-updated-at: stacks-block-height
    }))
    
    (ok true)
  )
)

;; Deactivate a species record (soft delete)
(define-public (deactivate-species (species-id uint))
  (let
    (
      (species-data (unwrap! (map-get? species species-id) ERR-SPECIES-NOT-FOUND))
      (is-admin (unwrap! (contract-call? .access-control check-is-admin tx-sender) ERR-NOT-AUTHORIZED))
    )
    ;; Only admins can deactivate
    (asserts! is-admin ERR-NOT-AUTHORIZED)
    
    ;; Check if already inactive
    (asserts! (get is-active species-data) ERR-SPECIES-NOT-FOUND)
    
    ;; Deactivate species
    (map-set species species-id (merge species-data {
      is-active: false,
      last-updated-at: stacks-block-height
    }))
    
    ;; Update status count
    (decrement-status-count (get conservation-status species-data))
    
    (ok true)
  )
)

;; ============================================
;; Read-Only Functions - Query Species
;; ============================================

;; Get species information by ID
(define-read-only (get-species-info (species-id uint))
  (ok (map-get? species species-id))
)

;; Get species ID by scientific name
(define-read-only (get-species-id-by-name (scientific-name (string-utf8 200)))
  (ok (map-get? scientific-name-to-id scientific-name))
)

;; Get total number of registered species
(define-read-only (get-total-species-count)
  (ok (- (var-get next-species-id) u1))
)

;; Get species count by conservation status
(define-read-only (get-species-count-by-status (status (string-ascii 50)))
  (ok (default-to u0 (map-get? species-count-by-status status)))
)

;; Check if a species exists and is active
(define-read-only (is-species-active (species-id uint))
  (match (map-get? species species-id)
    species-data (ok (get is-active species-data))
    (ok false)
  )
)

;; Get all valid conservation statuses
(define-read-only (get-valid-statuses)
  (ok (list
    STATUS-CRITICALLY-ENDANGERED
    STATUS-ENDANGERED
    STATUS-VULNERABLE
    STATUS-NEAR-THREATENED
    STATUS-EXTINCT-IN-WILD
    STATUS-EXTINCT
  ))
)

