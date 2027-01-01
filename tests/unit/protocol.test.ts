import { describe, expect, it } from 'vitest';
import {
  MAX_WS_BYTES,
  parseClientMessage,
  sanitizeNickname,
  sanitizeRoomCode,
} from '../../src/shared/protocol';

describe('3D multiplayer + Road Rash melee protocol validation', () => {
  it('sanitizes room codes and nicknames safely', () => {
    expect(sanitizeRoomCode('ab-9!z')).toBe('AB9Z');
    expect(sanitizeNickname('   ')).toBe('Pembalap');
  });

  it('validates theme settings, 3D use_item, melee_strike, and rejects invalid payloads', () => {
    expect(
      parseClientMessage(
        JSON.stringify({ type: 'update_settings', themeId: 'malam', fillBots: true }),
      ),
    ).toEqual({ type: 'update_settings', themeId: 'malam', fillBots: true });

    expect(
      parseClientMessage(
        JSON.stringify({ type: 'use_item', item: 'oli', z: 1200, laneX: 0.25 }),
      ),
    ).toEqual({ type: 'use_item', item: 'oli', z: 1200, laneX: 0.25 });

    expect(
      parseClientMessage(
        JSON.stringify({
          type: 'melee_strike',
          targetId: 'p2',
          action: 'kick_r',
          attackerZ: 2400,
          attackerLaneX: 0.15,
        }),
      ),
    ).toEqual({
      type: 'melee_strike',
      targetId: 'p2',
      action: 'kick_r',
      attackerZ: 2400,
      attackerLaneX: 0.15,
    });

    expect(parseClientMessage('{broken')).toBeNull();
    expect(parseClientMessage('x'.repeat(MAX_WS_BYTES + 10))).toBeNull();
    expect(
      parseClientMessage(
        JSON.stringify({ type: 'update_settings', themeId: 'salju', fillBots: true }),
      ),
    ).toBeNull();
    expect(
      parseClientMessage(
        JSON.stringify({
          type: 'melee_strike',
          targetId: 'p2',
          action: 'hadouken',
          attackerZ: 100,
          attackerLaneX: 0,
        }),
      ),
    ).toBeNull();
  });
});
