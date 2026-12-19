export type SettingFieldType = 'text' | 'password' | 'number' | 'boolean' | 'select';

export interface SettingOption {
  value: string;
  label: string;
}

export interface SettingFieldDef {
  key: string;
  label: string;
  type: SettingFieldType;
  defaultValue: string | number | boolean;
  step?: number;
  min?: number;
  max?: number;
  placeholder?: string;
  hint?: string;
  options?: SettingOption[];
}

export interface SettingCategoryDef {
  id: string;
  title: string;
  description: string;
  fields: SettingFieldDef[];
}

export const PALWORLD_SETTINGS_SCHEMA: SettingCategoryDef[] = [
  {
    id: 'general',
    title: 'General, Network & API',
    description: 'Server identity, passwords, ports, RCON, REST API, and platform crossplay.',
    fields: [
      { key: 'ServerName', label: 'Server Name', type: 'text', defaultValue: 'Default Palworld Server', placeholder: 'My Palworld Server' },
      { key: 'ServerDescription', label: 'Server Description', type: 'text', defaultValue: '', placeholder: 'Optional server description' },
      { key: 'ServerPassword', label: 'Server Password (Join)', type: 'password', defaultValue: '', placeholder: 'Optional join password' },
      { key: 'AdminPassword', label: 'Admin Password (RCON)', type: 'password', defaultValue: '', placeholder: 'Admin / RCON password' },
      {
        key: 'Difficulty',
        label: 'Difficulty Preset',
        type: 'select',
        defaultValue: 'None',
        options: [
          { value: 'None', label: 'None (Custom)' },
          { value: 'Casual', label: 'Casual' },
          { value: 'Normal', label: 'Normal' },
          { value: 'Hard', label: 'Hard' },
        ],
      },
      { key: 'ServerPlayerMaxNum', label: 'Max Players', type: 'number', defaultValue: 32, min: 1, max: 128 },
      { key: 'CoopPlayerMaxNum', label: 'Co-op Player Max', type: 'number', defaultValue: 4, min: 1, max: 32 },
      { key: 'PublicPort', label: 'Public Game Port', type: 'number', defaultValue: 8211, min: 1, max: 65535 },
      { key: 'PublicIP', label: 'Public IP Override', type: 'text', defaultValue: '', placeholder: 'Auto-detected if empty' },
      { key: 'Region', label: 'Server Region', type: 'text', defaultValue: '', placeholder: 'e.g. Asia, Europe, NA' },
      { key: 'CrossplayPlatforms', label: 'Crossplay Platforms', type: 'text', defaultValue: '(Steam,Xbox,PS5,Mac)', placeholder: '(Steam,Xbox,PS5,Mac)' },
      { key: 'BanListURL', label: 'Ban List URL', type: 'text', defaultValue: 'https://api.palworldgame.com/api/banlist.txt' },
      { key: 'RCONPort', label: 'RCON Port', type: 'number', defaultValue: 25575, min: 1, max: 65535 },
      { key: 'RESTAPIPort', label: 'REST API Port', type: 'number', defaultValue: 8212, min: 1, max: 65535 },
      { key: 'ChatPostLimitPerMinute', label: 'Chat Limit / Min', type: 'number', defaultValue: 30, min: 1 },
      {
        key: 'LogFormatType',
        label: 'Log Format Type',
        type: 'select',
        defaultValue: 'Text',
        options: [
          { value: 'Text', label: 'Text' },
          { value: 'Json', label: 'Json' },
        ],
      },
      { key: 'RCONEnabled', label: 'Enable RCON', type: 'boolean', defaultValue: true },
      { key: 'RESTAPIEnabled', label: 'Enable REST API', type: 'boolean', defaultValue: false },
      { key: 'bUseAuth', label: 'Use Steam/Platform Auth', type: 'boolean', defaultValue: true },
      { key: 'bAllowClientMod', label: 'Allow Client Mods', type: 'boolean', defaultValue: false },
      { key: 'bIsMultiplay', label: 'Multiplayer Enabled', type: 'boolean', defaultValue: false },
      { key: 'bShowPlayerList', label: 'Show Online Player List', type: 'boolean', defaultValue: true },
      { key: 'bIsShowJoinLeftMessage', label: 'Show Join/Leave Messages', type: 'boolean', defaultValue: true },
    ],
  },
  {
    id: 'survival',
    title: 'Player, Stamina & Survival',
    description: 'Player stamina, hunger, HP regen, item weight, durability, and death rules.',
    fields: [
      { key: 'ExpRate', label: 'EXP Rate Multiplier', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'ItemWeightRate', label: 'Item Weight Multiplier', type: 'number', defaultValue: 1.0, step: 0.05, min: 0, hint: '0.2 = items weigh 80% less' },
      { key: 'PlayerStaminaDecreaceRate', label: 'Player Stamina Drain', type: 'number', defaultValue: 1.0, step: 0.05, min: 0, hint: '0.1 = stamina lasts 10x longer' },
      { key: 'PlayerStomachDecreaceRate', label: 'Player Hunger Drain', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'PlayerAutoHPRegeneRate', label: 'Player Auto HP Regen', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'PlayerAutoHpRegeneRateInSleep', label: 'Player Sleep HP Regen', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'EquipmentDurabilityDamageRate', label: 'Equipment Durability Loss', type: 'number', defaultValue: 1.0, step: 0.1, min: 0, hint: '0 = no durability loss' },
      { key: 'ItemCorruptionMultiplier', label: 'Food Spoil Multiplier', type: 'number', defaultValue: 1.0, step: 0.1, min: 0, hint: '0 = food never spoils' },
      {
        key: 'DeathPenalty',
        label: 'Death Penalty',
        type: 'select',
        defaultValue: 'All',
        options: [
          { value: 'None', label: 'None (Keep all items & Pals)' },
          { value: 'Item', label: 'Item (Drop inventory items only)' },
          { value: 'ItemAndEquipment', label: 'ItemAndEquipment (Drop items + gear)' },
          { value: 'All', label: 'All (Drop items, gear, and Pals)' },
        ],
      },
      { key: 'bEnableFastTravel', label: 'Enable Fast Travel', type: 'boolean', defaultValue: true },
      { key: 'bIsStartLocationSelectByMap', label: 'Select Start Location on Map', type: 'boolean', defaultValue: true },
      { key: 'bExistPlayerAfterLogout', label: 'Keep Player Body After Logout', type: 'boolean', defaultValue: false },
      { key: 'bEnableNonLoginPenalty', label: 'Enable Non-Login Penalty', type: 'boolean', defaultValue: true },
      { key: 'bHardcore', label: 'Hardcore Mode', type: 'boolean', defaultValue: false },
      { key: 'bPalLost', label: 'Hardcore: Lose Pals on Death', type: 'boolean', defaultValue: false },
      { key: 'bCharacterRecreateInHardcore', label: 'Hardcore: Recreate Character', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'pals',
    title: 'Pals, Capture & Breeding',
    description: 'Pal capture rate, spawns, stamina, hunger, HP regen, ranch speed, and egg hatching.',
    fields: [
      { key: 'PalCaptureRate', label: 'Pal Capture Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'PalSpawnNumRate', label: 'Pal Spawn Multiplier', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'PalStaminaDecreaceRate', label: 'Pal Stamina Drain', type: 'number', defaultValue: 1.0, step: 0.05, min: 0, hint: '0.1 = mounts sprint 10x longer' },
      { key: 'PalStomachDecreaceRate', label: 'Pal Hunger Drain', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'PalAutoHPRegeneRate', label: 'Pal Auto HP Regen', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'PalAutoHpRegeneRateInSleep', label: 'Pal Sleep HP Regen', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'PalEggDefaultHatchingTime', label: 'Egg Hatching Time (Hours)', type: 'number', defaultValue: 72.0, step: 0.5, min: 0, hint: '0 = instant egg incubation' },
      { key: 'WorkSpeedRate', label: 'Pal Work Speed Multiplier', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'MonsterFarmActionSpeedRate', label: 'Ranch / Farm Speed Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'bAllowGlobalPalboxExport', label: 'Allow Global Palbox Export', type: 'boolean', defaultValue: true },
      { key: 'bAllowGlobalPalboxImport', label: 'Allow Global Palbox Import', type: 'boolean', defaultValue: true },
    ],
  },
  {
    id: 'combat',
    title: 'Combat & Damage Multipliers',
    description: 'Attack and defense scaling for players, Pals, and structures.',
    fields: [
      { key: 'PlayerDamageRateAttack', label: 'Player Damage Dealt', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'PlayerDamageRateDefense', label: 'Player Damage Taken', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'PalDamageRateAttack', label: 'Pal Damage Dealt', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'PalDamageRateDefense', label: 'Pal Damage Taken', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'BuildObjectHpRate', label: 'Structure HP Multiplier', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'BuildObjectDamageRate', label: 'Damage to Structures', type: 'number', defaultValue: 1.0, step: 0.1, min: 0 },
      { key: 'BuildObjectDeteriorationDamageRate', label: 'Structure Decay Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0, hint: '0 = no decay outside base' },
    ],
  },
  {
    id: 'world',
    title: 'World, Gathering, Drops & Time',
    description: 'Day/night cycle, resource gathering, enemy drops, supply drops, and randomizer.',
    fields: [
      { key: 'DayTimeSpeedRate', label: 'Day Time Speed Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'NightTimeSpeedRate', label: 'Night Time Speed Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'CollectionDropRate', label: 'Gatherable Drop Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'CollectionObjectHpRate', label: 'Gatherable Object HP', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'CollectionObjectRespawnSpeedRate', label: 'Resource Respawn Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'EnemyDropItemRate', label: 'Enemy Drop Item Rate', type: 'number', defaultValue: 1.0, step: 0.1, min: 0.1 },
      { key: 'SupplyDropSpan', label: 'Supply Drop Interval (Min)', type: 'number', defaultValue: 180, step: 10, min: 0 },
      { key: 'DropItemMaxNum', label: 'Max Dropped Items', type: 'number', defaultValue: 3000, min: 0 },
      { key: 'DropItemMaxNum_UNKO', label: 'Max Dropped UNKO Items', type: 'number', defaultValue: 100, min: 0 },
      { key: 'DropItemAliveMaxHours', label: 'Dropped Item Lifetime (Hrs)', type: 'number', defaultValue: 1.0, step: 0.5, min: 0 },
      {
        key: 'RandomizerType',
        label: 'Pal Randomizer Mode',
        type: 'select',
        defaultValue: 'None',
        options: [
          { value: 'None', label: 'None (Standard Spawns)' },
          { value: 'Region', label: 'Region (Random by Region)' },
          { value: 'All', label: 'All (Fully Randomized)' },
        ],
      },
      { key: 'RandomizerSeed', label: 'Randomizer Seed', type: 'text', defaultValue: '', placeholder: 'Optional seed string' },
      { key: 'bEnableInvaderEnemy', label: 'Enable Base Raids (Invaders)', type: 'boolean', defaultValue: true },
      { key: 'bActiveUNKO', label: 'Enable UNKO Drops', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'guilds',
    title: 'Bases, Guilds & PvP',
    description: 'Guild limits, base camp limits, PvP rules, friendly fire, and inactivity cleanup.',
    fields: [
      { key: 'BaseCampMaxNum', label: 'Server Total Base Camps Max', type: 'number', defaultValue: 128, min: 1 },
      { key: 'BaseCampWorkerMaxNum', label: 'Base Camp Worker Max', type: 'number', defaultValue: 15, min: 1, max: 50 },
      { key: 'BaseCampMaxNumInGuild', label: 'Base Camps Max Per Guild', type: 'number', defaultValue: 4, min: 1, max: 20 },
      { key: 'GuildPlayerMaxNum', label: 'Max Players Per Guild', type: 'number', defaultValue: 20, min: 1, max: 100 },
      { key: 'MaxBuildingLimitNum', label: 'Max Buildings Per Base (0=Unlimited)', type: 'number', defaultValue: 0, min: 0 },
      { key: 'AutoResetGuildTimeNoOnlinePlayers', label: 'Guild Auto-Reset Hours', type: 'number', defaultValue: 72.0, step: 1, min: 0 },
      { key: 'bIsPvP', label: 'Enable PvP', type: 'boolean', defaultValue: false },
      { key: 'bEnablePlayerToPlayerDamage', label: 'Player to Player Damage', type: 'boolean', defaultValue: false },
      { key: 'bEnableFriendlyFire', label: 'Friendly Fire', type: 'boolean', defaultValue: false },
      { key: 'bEnableDefenseOtherGuildPlayer', label: 'Defense Against Other Guilds', type: 'boolean', defaultValue: false },
      { key: 'bAutoResetGuildNoOnlinePlayers', label: 'Auto-Reset Inactive Guilds', type: 'boolean', defaultValue: false },
      { key: 'bCanPickupOtherGuildDeathPenaltyDrop', label: 'Loot Other Guild Death Drops', type: 'boolean', defaultValue: false },
      { key: 'bBuildAreaLimit', label: 'Enforce Build Area Limits', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'performance',
    title: 'Performance & Save Backups',
    description: 'Server tick/culling distance, physics item caps, and built-in autosave intervals.',
    fields: [
      { key: 'AutoSaveSpan', label: 'Auto Save Interval (Sec)', type: 'number', defaultValue: 30.0, step: 5, min: 10 },
      { key: 'PhysicsActiveDropItemMaxNum', label: 'Physics Active Drop Cap', type: 'number', defaultValue: 3000, min: 0 },
      { key: 'ServerReplicatePawnCullDistance', label: 'Pawn Cull Distance', type: 'number', defaultValue: 15000.0, step: 500, min: 1000 },
      { key: 'bIsUseBackupSaveData', label: 'Use Built-in Backup Saves', type: 'boolean', defaultValue: true },
    ],
  },
];

export const SCHEMA_KEY_SET = new Set<string>(
  PALWORLD_SETTINGS_SCHEMA.flatMap((cat) => cat.fields.map((f) => f.key))
);
