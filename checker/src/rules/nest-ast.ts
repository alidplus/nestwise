import type { SourceFile } from 'ts-morph';

/** Calls that mean "this controller is doing persistence", not "the service is named update". */
export function controllerPersistence(text: string): boolean {
  if (/\.(save|remove|createQueryBuilder)\s*\(/.test(text)) return true;
  return /(?:repo|repository|manager|dataSource|entityManager)\w*\.(?:update|delete|insert|find|findOne|query)\s*\(/i.test(
    text,
  );
}

/** Database access inside a loop. Array.prototype.find is not a query. */
export function loopDbAccess(text: string): boolean {
  if (/\.query\s*\(|createQueryBuilder\s*\(/.test(text)) return true;
  return /(?:repo|repository|manager|dataSource|entityManager)\w*\.(?:find|findOne|findOneBy|findBy)\s*\(/i.test(
    text,
  );
}

export function writeOperationCount(bodyText: string): number {
  const saves = bodyText.match(/\.save\s*\(/g)?.length ?? 0;
  const other =
    bodyText.match(/(?:repo|repository|manager|dataSource)\w*\.(?:update|delete|insert|remove)\s*\(/gi)?.length ?? 0;
  return saves + other;
}

const TYPE_VALIDATORS = new Set([
  'IsString',
  'IsNotEmpty',
  'IsEmail',
  'IsUUID',
  'IsInt',
  'IsNumber',
  'IsBoolean',
  'IsEnum',
  'IsDate',
  'IsDateString',
  'IsISO8601',
  'IsUrl',
  'IsArray',
  'IsObject',
  'IsIn',
  'IsPositive',
  'IsNegative',
  'IsDefined',
  'Min',
  'Max',
  'MinLength',
  'MaxLength',
  'Length',
  'Matches',
  'ArrayMinSize',
  'ArrayMaxSize',
  'ArrayNotEmpty',
  'ArrayUnique',
  'ValidateNested',
  'Equals',
  'NotEquals',
  'Contains',
  'NotContains',
  'Allow',
]);

export function isTypeValidator(name: string): boolean {
  return TYPE_VALIDATORS.has(name);
}

export function importedEntityNames(sourceFile: SourceFile): Set<string> {
  const names = new Set<string>();
  for (const imp of sourceFile.getImportDeclarations()) {
    const spec = imp.getModuleSpecifierValue();
    if (!spec.includes('.entity') && !spec.includes('.orm-entity')) continue;
    for (const named of imp.getNamedImports()) names.add(named.getName());
    const def = imp.getDefaultImport();
    if (def) names.add(def.getText());
  }
  return names;
}

export function typeUsesEntity(typeText: string, entityNames: Set<string>): boolean {
  if (!typeText) return false;
  if (typeText.includes('Entity') && !typeText.includes('Dto')) return true;
  for (const name of entityNames) {
    if (new RegExp(`\\b${name}\\b`).test(typeText)) return true;
  }
  return false;
}
