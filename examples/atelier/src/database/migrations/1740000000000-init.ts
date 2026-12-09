import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1740000000000 implements MigrationInterface {
  name = 'Init1740000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TABLE "users" ("id" uuid PRIMARY KEY, "email" varchar NOT NULL UNIQUE, "passwordHash" varchar NOT NULL)',
    );
    await queryRunner.query(
      'CREATE TABLE "organizations" ("id" uuid PRIMARY KEY, "name" varchar NOT NULL)',
    );
    await queryRunner.query(
      'CREATE TABLE "memberships" ("id" uuid PRIMARY KEY, "organizationId" uuid NOT NULL, "userId" uuid NOT NULL, "role" varchar NOT NULL)',
    );
    await queryRunner.query(
      'CREATE TABLE "engagements" ("id" uuid PRIMARY KEY, "organizationId" uuid NOT NULL, "name" varchar NOT NULL)',
    );
    await queryRunner.query(
      'CREATE TABLE "invoices" ("id" uuid PRIMARY KEY, "organizationId" uuid NOT NULL, "customerName" varchar NOT NULL, "totalCents" integer NOT NULL)',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "invoices"');
    await queryRunner.query('DROP TABLE "engagements"');
    await queryRunner.query('DROP TABLE "memberships"');
    await queryRunner.query('DROP TABLE "organizations"');
    await queryRunner.query('DROP TABLE "users"');
  }
}
