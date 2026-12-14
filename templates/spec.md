---
context: billing
feature: issue-invoice
prefix: INV
status: draft
version: 1
updated: 2026-01-15
changed-by: []
superseded-by:
retired: []
---
# Issue invoice

## Purpose

One or two sentences in domain words: who needs what, and why it matters to the business.

## Terms

Invoice, Engagement, Money

## Criteria

### INV-01 An invoice needs at least one line

Given an engagement with no billable lines
When the firm issues an invoice for it
Then the invoice is rejected as empty
Maps to: Invoice.issue() · invariant IV-1
Verified by: test

### INV-02 An issued invoice keeps the price it was issued at

Given an issued invoice and a later change to the engagement rate
When the invoice is read again
Then its total is unchanged
Maps to: Invoice · event InvoiceIssued
Verified by: test

## Open Questions

- Does a credit note reopen an issued invoice? Assumed: no. Open because finance has not answered.

## Changes

- v1 2026-01-15 created
