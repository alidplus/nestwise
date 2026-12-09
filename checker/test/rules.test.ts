import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Project } from 'ts-morph';
import { afterEach, describe, expect, it } from 'vitest';
import { check, listRules, loadConfig } from '../src/index.js';
import { rules } from '../src/rules/index.js';
import type { CheckerConfig, Finding } from '../src/types.js';

function analyze(filePath: string, text: string, config: CheckerConfig = {}): Finding[] {
  const project = new Project({
    compilerOptions: { strict: true },
    skipFileDependencyResolution: true,
    useInMemoryFileSystem: true,
  });
  const sourceFile = project.createSourceFile(filePath, text);
  return rules.flatMap((rule) => rule.check(sourceFile, project, config));
}

function ids(findings: Finding[]): string[] {
  return [...new Set(findings.map((finding) => finding.rule))].sort();
}

describe('rule catalogue', () => {
  it('ships a high-signal set and stable ids', () => {
    expect(listRules().length).toBeGreaterThanOrEqual(15);
    expect(listRules().length).toBeLessThanOrEqual(25);
    expect(new Set(rules.map((rule) => rule.id)).size).toBe(rules.length);
  });
});

describe('architecture rules', () => {
  it('flags a fat controller and accepts a thin one', () => {
    const fat = analyze(
      '/app/src/users/users.controller.ts',
      `
        @Controller('users')
        export class UsersController {
          @Get()
          list() {
            const a = 1;
            const b = 2;
            const c = 3;
            const d = 4;
            const e = 5;
            const f = 6;
            const g = 7;
            const h = 8;
            const i = 9;
            const j = 10;
            return a + b + c + d + e + f + g + h + i + j;
          }
        }
      `,
    );
    expect(ids(fat)).toContain('fat-controller');

    const thin = analyze(
      '/app/src/users/users.controller.ts',
      `
        @Controller('users')
        @UseGuards(AuthGuard)
        export class UsersController {
          constructor(private readonly users: UsersService) {}
          @Get()
          list(): Promise<UserResponseDto> {
            return this.users.list();
          }
        }
      `,
    );
    expect(ids(thin)).not.toContain('fat-controller');
    expect(ids(thin)).not.toContain('repository-in-controller');
    expect(ids(thin)).not.toContain('missing-auth-guard');
  });

  it('flags repositories and entity bodies in controllers', () => {
    const findings = analyze(
      '/app/src/users/users.controller.ts',
      `
        @Controller('users')
        @UseGuards(AuthGuard)
        export class UsersController {
          constructor(@InjectRepository(UserEntity) private readonly users: UserRepository) {}
          @Post()
          create(@Body() body: UserEntity): Promise<UserEntity> {
            return this.users.save(body);
          }
        }
      `,
    );
    expect(ids(findings)).toEqual(
      expect.arrayContaining([
        'repository-in-controller',
        'body-typed-as-entity',
        'entity-as-response',
        'fat-controller',
      ]),
    );
  });

  it('flags circular forwardRef and @Global feature modules', () => {
    const cycle = analyze(
      '/app/src/orders/orders.module.ts',
      `
        @Module({ imports: [forwardRef(() => BillingModule)] })
        export class OrdersModule {}
      `,
    );
    expect(ids(cycle)).toContain('circular-dependency');

    const global = analyze(
      '/app/src/billing/billing.module.ts',
      `
        @Global()
        @Module({})
        export class BillingModule {}
      `,
    );
    expect(ids(global)).toContain('global-feature-module');

    const config = analyze(
      '/app/src/config/config.module.ts',
      `
        @Global()
        @Module({})
        export class ConfigModule {}
      `,
    );
    expect(ids(config)).not.toContain('global-feature-module');
  });

  it('flags modules that import everything', () => {
    const findings = analyze(
      '/app/src/users/users.module.ts',
      `
        @Module({
          imports: [A, B, C, D, E, F, G, H, I],
        })
        export class UsersModule {}
      `,
    );
    expect(ids(findings)).toContain('god-module');
  });

  it('enforces declared context boundaries', () => {
    const config: CheckerConfig = {
      shared: ['src/shared'],
      contexts: {
        tenancy: { path: 'src/tenancy', mayImport: [] },
        billing: { path: 'src/billing', mayImport: ['tenancy'] },
      },
    };
    const illegal = analyze(
      '/app/src/tenancy/tenant.service.ts',
      `import { InvoiceService } from '../billing/invoice.service';
       export class TenantService {}`,
      config,
    );
    expect(ids(illegal)).toContain('cross-context-import');

    const legal = analyze(
      '/app/src/billing/invoice.service.ts',
      `import { TenantService } from '../tenancy/tenant.service';
       export class InvoiceService {}`,
      config,
    );
    expect(ids(legal)).not.toContain('cross-context-import');
  });
});

describe('safety rules', () => {
  it('flags SQL built with interpolation or concatenation', () => {
    const findings = analyze(
      '/app/src/users/user.repository.ts',
      `
        export class UserRepository {
          find(id: string) {
            return this.db.query(\`SELECT * FROM users WHERE id = '\${id}'\`);
          }
          remove(id: string) {
            return this.db.query('DELETE FROM users WHERE id = ' + id);
          }
        }
      `,
    );
    expect(findings.filter((finding) => finding.rule === 'sql-injection')).toHaveLength(2);
  });

  it('flags hardcoded secrets', () => {
    const liveKey = ['sk', 'live', 'abcdefghijklmnopqrstuvwxyz'].join('_');
    const findings = analyze(
      '/app/src/billing/stripe.client.ts',
      'export const stripe = { apiKey: \'' + liveKey + '\' };',
    );
    expect(ids(findings)).toContain('hardcoded-secret');
    expect(liveKey.startsWith('sk' + '_live_')).toBe(true);
  });

  it('requires ValidationPipe whitelist in main.ts', () => {
    const open = analyze(
      '/app/src/main.ts',
      `
        export function bootstrap() {
          app.useGlobalPipes(new ValidationPipe({ transform: true }));
        }
      `,
    );
    expect(ids(open)).toContain('missing-validation-whitelist');

    const closed = analyze(
      '/app/src/main.ts',
      `
        export function bootstrap() {
          app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
        }
      `,
    );
    expect(ids(closed)).not.toContain('missing-validation-whitelist');
  });

  it('requires class-validator decorators on DTO fields', () => {
    const findings = analyze(
      '/app/src/users/dto/create-user.dto.ts',
      `
        export class CreateUserDto {
          name: string;
          @IsOptional()
          nickname?: string;
        }
      `,
    );
    expect(findings.filter((finding) => finding.rule === 'missing-dto-validation')).toHaveLength(1);
    expect(findings[0]?.message).toContain('name');
  });

  it('flags swallowed errors, any, console.log, and process.env', () => {
    const findings = analyze(
      '/app/src/users/users.service.ts',
      `
        export class UsersService {
          run(input: any) {
            console.log(input);
            const url = process.env.DATABASE_URL;
            try {
              this.work(url);
            } catch (error) {
            }
            return input;
          }
        }
      `,
    );
    expect(ids(findings)).toEqual(
      expect.arrayContaining(['any-type', 'console-log', 'process-env-outside-config', 'swallowed-error']),
    );
  });

  it('flags multi-writes without a transaction and N+1 loops', () => {
    const writes = analyze(
      '/app/src/orders/orders.service.ts',
      `
        export class OrdersService {
          place() {
            this.orders.save(order);
            this.audit.save(entry);
          }
        }
      `,
    );
    expect(ids(writes)).toContain('missing-transaction');

    const transactional = analyze(
      '/app/src/orders/orders.service.ts',
      `
        export class OrdersService {
          place() {
            return this.dataSource.transaction(async (manager) => {
              manager.save(order);
              manager.save(entry);
            });
          }
        }
      `,
    );
    expect(ids(transactional)).not.toContain('missing-transaction');

    const loop = analyze(
      '/app/src/orders/orders.service.ts',
      `
        export async function hydrate(users: Array<{ id: string }>) {
          for (const user of users) {
            await repo.findOne(user.id);
          }
        }
      `,
    );
    expect(ids(loop)).toContain('n1-query');
  });

  it('flags routes with no auth guard', () => {
    const findings = analyze(
      '/app/src/reports/reports.controller.ts',
      `
        @Controller('reports')
        export class ReportsController {
          @Get()
          list() { return this.reports.list(); }
        }
      `,
    );
    expect(ids(findings)).toContain('missing-auth-guard');
  });

});

describe('check() on a project', () => {
  const roots: string[] = [];

  afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  });

  it('reads a nestwise fence in ARCHITECTURE.md and returns exit-worthy findings', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-'));
    roots.push(root);
    await mkdir(path.join(root, 'src', 'tenancy'), { recursive: true });
    await writeFile(
      path.join(root, 'ARCHITECTURE.md'),
      '# Architecture\n\n```nestwise\n{"contexts":{"tenancy":{"path":"src/tenancy","mayImport":[]},"billing":{"path":"src/billing"}},"shared":["src/shared"]}\n```\n',
    );
    await writeFile(
      path.join(root, 'src', 'tenancy', 'tenant.service.ts'),
      `import { Invoice } from '../billing/invoice';\nexport class TenantService {}\n`,
    );
    await writeFile(path.join(root, 'src', 'tenancy', 'ignored.spec.ts'), `export const x: any = 1;\n`);

    const loaded = loadConfig(root);
    expect(loaded.contexts?.tenancy?.path).toBe('src/tenancy');

    const result = await check({ root, quiet: true });
    expect(result.findings.map((finding) => finding.rule)).toContain('cross-context-import');
    expect(result.findings.some((finding) => finding.file.endsWith('.spec.ts'))).toBe(false);
  });

  it('stays quiet on a small conventional module', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-clean-'));
    roots.push(root);
    await mkdir(path.join(root, 'src', 'users', 'dto'), { recursive: true });
    await writeFile(
      path.join(root, 'src', 'main.ts'),
      `export function bootstrap() {
        app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
      }
      `,
    );
    await writeFile(
      path.join(root, 'src', 'users', 'dto', 'create-user.dto.ts'),
      `export class CreateUserDto {
        @IsString()
        @IsNotEmpty()
        name: string;
      }
      `,
    );
    await writeFile(
      path.join(root, 'src', 'users', 'users.controller.ts'),
      `@Controller('users')
      @UseGuards(AuthGuard)
      export class UsersController {
        constructor(private readonly users: UsersService) {}
        @Post()
        create(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
          return this.users.create(dto);
        }
      }
      `,
    );
    await writeFile(
      path.join(root, 'src', 'users', 'users.service.ts'),
      `export class UsersService {
        create(dto: CreateUserDto) {
          return this.repo.save(dto);
        }
      }
      `,
    );
    await writeFile(
      path.join(root, 'src', 'users', 'users.module.ts'),
      `@Module({ imports: [ConfigModule], controllers: [UsersController], providers: [UsersService] })
      export class UsersModule {}
      `,
    );

    const result = await check({ root, quiet: true });
    expect(result.findings).toEqual([]);
  });

  it('honors an inline disable comment', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'nestwise-ignore-'));
    roots.push(root);
    await mkdir(path.join(root, 'src'), { recursive: true });
    await writeFile(
      path.join(root, 'src', 'boot.ts'),
      `export function boot() {
        // nestwise-disable-next-line console-log
        console.log('boot');
      }
      `,
    );
    const result = await check({ root, quiet: true });
    expect(result.findings.map((finding) => finding.rule)).not.toContain('console-log');
  });
});
