;; Title: Genetic Data Storage Contract
;; Description: Specialized contract for storing and managing genetic data entries
;; Version: 1.0.0

;; ============================================
;; Constants
;; ============================================

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u300))
(define-constant ERR-GENETIC-DATA-NOT-FOUND (err u301))
(define-constant ERR-SPECIES-NOT-FOUND (err u302))
(define-constant ERR-INVALID-GENETIC-HASH (err u303))
(define-constant ERR-INVALID-DATA-TYPE (err u304))
(define-constant ERR-DATA-ALREADY-EXISTS (err u305))

;; Data type constants
(define-constant DATA-TYPE-DNA-SEQUENCE "DNA Sequence")
(define-constant DATA-TYPE-GENOME-ASSEMBLY "Genome Assembly")
(define-constant DATA-TYPE-PROTEIN-ANALYSIS "Protein Analysis")
(define-constant DATA-TYPE-PHYLOGENETIC "Phylogenetic Data")
(define-constant DATA-TYPE-POPULATION-GENETICS "Population Genetics")
(define-constant DATA-TYPE-OTHER "Other")

;; ============================================
;; Data Variables
;; ============================================

;; Counter for genetic data entry IDs
(define-data-var next-data-id uint u1)

;; ============================================
;; Data Maps
;; ============================================

;; Main genetic data storage map
(define-map genetic-data
  uint
  {
    species-id: uint,
    genetic-hash: (buff 32),
    data-type: (string-ascii 50),
    description: (string-utf8 500),
    source-lab: (string-ascii 100),
    submitted-by: principal,
    submitted-at: uint,
    is-verified: bool,
    verified-by: (optional principal),
    verified-at: (optional uint)
  }
)

;; Map genetic hashes to data IDs (for uniqueness check)
(define-map genetic-hash-to-id
  (buff 32)
  uint
)

;; Map species IDs to their data entry IDs (for lookup)
(define-map species-data-entries
  { species-id: uint, index: uint }
  uint
)

;; Track number of data entries per species
(define-map species-data-count
  uint
  uint
)

;; ============================================
;; Private Functions
;; ============================================

;; Check if caller is authorized (admin or researcher)
(define-private (is-authorized)
  (or
    (unwrap! (contract-call? .access-control check-is-admin tx-sender) false)
    (unwrap! (contract-call? .access-control check-is-researcher tx-sender) false)
  )
)

;; Check if caller is admin
(define-private (is-admin)
  (unwrap! (contract-call? .access-control check-is-admin tx-sender) false)
)

;; Validate data type
(define-private (is-valid-data-type (data-type (string-ascii 50)))
  (or
    (is-eq data-type DATA-TYPE-DNA-SEQUENCE)
    (or
      (is-eq data-type DATA-TYPE-GENOME-ASSEMBLY)
      (or
        (is-eq data-type DATA-TYPE-PROTEIN-ANALYSIS)
        (or
          (is-eq data-type DATA-TYPE-PHYLOGENETIC)
          (or
            (is-eq data-type DATA-TYPE-POPULATION-GENETICS)
            (is-eq data-type DATA-TYPE-OTHER)
          )
        )
      )
    )
  )
)

;; Check if species exists and is active
(define-private (is-species-valid (species-id uint))
  (unwrap! (contract-call? .species-registry is-species-active species-id) false)
)

;; ============================================
;; Public Functions - Data Submission
;; ============================================

;; Submit new genetic data entry
(define-public (submit-genetic-data
    (species-id uint)
    (genetic-hash (buff 32))
    (data-type (string-ascii 50))
    (description (string-utf8 500))
    (source-lab (string-ascii 100))
  )
  (let
    (
      (data-id (var-get next-data-id))
      (species-count (default-to u0 (map-get? species-data-count species-id)))
    )
    ;; Validate authorization
    (asserts! (is-authorized) ERR-NOT-AUTHORIZED)
    
    ;; Validate species exists and is active
    (asserts! (is-species-valid species-id) ERR-SPECIES-NOT-FOUND)
    
    ;; Validate inputs
    (asserts! (> (len genetic-hash) u0) ERR-INVALID-GENETIC-HASH)
    (asserts! (is-valid-data-type data-type) ERR-INVALID-DATA-TYPE)
    
    ;; Check if genetic hash already exists
    (asserts! (is-none (map-get? genetic-hash-to-id genetic-hash)) ERR-DATA-ALREADY-EXISTS)
    
    ;; Store genetic data
    (map-set genetic-data data-id {
      species-id: species-id,
      genetic-hash: genetic-hash,
      data-type: data-type,
      description: description,
      source-lab: source-lab,
      submitted-by: tx-sender,
      submitted-at: stacks-block-height,
      is-verified: false,
      verified-by: none,
      verified-at: none
    })
    
    ;; Map genetic hash to data ID
    (map-set genetic-hash-to-id genetic-hash data-id)
    
    ;; Add to species data entries
    (map-set species-data-entries
      { species-id: species-id, index: species-count }
      data-id
    )
    
    ;; Update species data count
    (map-set species-data-count species-id (+ species-count u1))
    
    ;; Increment data ID counter
    (var-set next-data-id (+ data-id u1))
    
    ;; Return data ID
    (ok data-id)
  )
)

;; Verify genetic data (admin only)
(define-public (verify-genetic-data (data-id uint))
  (let
    (
      (data-entry (unwrap! (map-get? genetic-data data-id) ERR-GENETIC-DATA-NOT-FOUND))
    )
    ;; Only admins can verify
    (asserts! (is-admin) ERR-NOT-AUTHORIZED)
    
    ;; Update verification status
    (map-set genetic-data data-id (merge data-entry {
      is-verified: true,
      verified-by: (some tx-sender),
      verified-at: (some stacks-block-height)
    }))
    
    (ok true)
  )
)

;; ============================================
;; Read-Only Functions - Query Data
;; ============================================

;; Get genetic data entry by ID
(define-read-only (get-genetic-data (data-id uint))
  (ok (map-get? genetic-data data-id))
)

;; Get data ID by genetic hash
(define-read-only (get-data-id-by-hash (genetic-hash (buff 32)))
  (ok (map-get? genetic-hash-to-id genetic-hash))
)

;; Get number of data entries for a species
(define-read-only (get-species-data-count (species-id uint))
  (ok (default-to u0 (map-get? species-data-count species-id)))
)

;; Get data entry ID for species at specific index
(define-read-only (get-species-data-at-index (species-id uint) (index uint))
  (ok (map-get? species-data-entries { species-id: species-id, index: index }))
)

;; Get total number of genetic data entries
(define-read-only (get-total-data-count)
  (ok (- (var-get next-data-id) u1))
)

;; Check if genetic data is verified
(define-read-only (is-data-verified (data-id uint))
  (match (map-get? genetic-data data-id)
    data-entry (ok (get is-verified data-entry))
    (ok false)
  )
)

;; Get all valid data types
(define-read-only (get-valid-data-types)
  (ok (list
    DATA-TYPE-DNA-SEQUENCE
    DATA-TYPE-GENOME-ASSEMBLY
    DATA-TYPE-PROTEIN-ANALYSIS
    DATA-TYPE-PHYLOGENETIC
    DATA-TYPE-POPULATION-GENETICS
    DATA-TYPE-OTHER
  ))
)

