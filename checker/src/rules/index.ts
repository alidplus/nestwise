import type { Rule } from '../types.js';
import { fatControllerRule } from './fat-controller.js';
import { repositoryInControllerRule } from './repository-in-controller.js';
import { missingDtoValidationRule } from './missing-dto-validation.js';
import { entityAsResponseRule } from './entity-as-response.js';
import { anyTypeRule } from './any-type.js';
import { swallowedErrorRule } from './swallowed-error.js';
import { processEnvRule } from './process-env.js';
import { missingTransactionRule } from './missing-transaction.js';
import { circularDependencyRule } from './circular-dependency.js';
import { godModuleRule } from './god-module.js';
import { sqlInjectionRule } from './sql-injection.js';
import { missingWhitelistRule } from './missing-whitelist.js';
import { hardcodedSecretRule } from './hardcoded-secret.js';
import { missingAuthGuardRule } from './missing-auth-guard.js';
import { n1QueryRule } from './n1-query.js';
import { crossContextImportRule } from './cross-context-import.js';
import { globalFeatureModuleRule } from './global-feature-module.js';
import { consoleLogRule } from './console-log.js';
import { bodyTypedAsEntityRule } from './body-typed-as-entity.js';
import { clientTenantIdRule } from './client-tenant-id.js';
import { typeormSynchronizeRule } from './typeorm-synchronize.js';
import { layoutRules } from './layout-rules.js';
import { modelRules } from './model-rules.js';
import { specRules } from './spec-rules.js';

export const rules: Rule[] = [
  // P0 - Security
  sqlInjectionRule,
  hardcodedSecretRule,
  
  // P0 - Data Integrity
  missingWhitelistRule,
  
  // P1 - Architecture
  fatControllerRule,
  repositoryInControllerRule,
  entityAsResponseRule,
  circularDependencyRule,
  godModuleRule,
  crossContextImportRule,
  ...layoutRules,
  ...modelRules,
  ...specRules,
  globalFeatureModuleRule,
  bodyTypedAsEntityRule,
  clientTenantIdRule,
  typeormSynchronizeRule,
  
  // P1 - Validation
  missingDtoValidationRule,
  
  // P1 - Error Handling
  swallowedErrorRule,
  
  // P2 - Configuration
  processEnvRule,
  missingAuthGuardRule,
  
  // P2 - Data
  missingTransactionRule,
  
  // P2 - Performance
  n1QueryRule,
  
  // P3 - Code Quality
  anyTypeRule,
  consoleLogRule,
];
