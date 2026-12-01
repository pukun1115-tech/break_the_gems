import {
    CHUNK_SIZE_X,
    CHUNK_SIZE_Y,
    CHUNK_SIZE_Z,

    PLAYER_HIT_X,
    PLAYER_HIT_Y,
    PLAYER_HIT_Y_CROUCH,
    PLAYER_HIT_Z
} from "./config.js";

/** @import { ID, Player, Vec3 } from "./types.js" */
/** @import { Chunk } from "./chunk.js" */

/**
 * @param {{ pos: Vec3, scale: Vec3 }} s
 * @param {{ pos: Vec3, scale: Vec3 }} t
 * @returns {boolean}
 */
export function check_AABB_collision(s, t) {
    const s_max = {
        x: s.pos.x + s.scale.x,
        y: s.pos.y + s.scale.y,
        z: s.pos.z + s.scale.z
    };
    const s_min = {
        x: s.pos.x,
        y: s.pos.y,
        z: s.pos.z
    };
    
    const t_max = {
        x: t.pos.x + t.scale.x,
        y: t.pos.y + t.scale.y,
        z: t.pos.z + t.scale.z
    };
    const t_min = {
        x: t.pos.x,
        y: t.pos.y,
        z: t.pos.z
    };

    const hx = (s_max.x > t_min.x && s_min.x < t_max.x);
    const hy = (s_max.y > t_min.y && s_min.y < t_max.y);
    const hz = (s_max.z > t_min.z && s_min.z < t_max.z);

    return (hx && hy && hz);
}

/**
 * @param {Map<string, Chunk>} chunks
 * @param {number} px
 * @param {number} py
 * @param {number} pz
 * @param {boolean} crouch
 * @returns {{
 *     max_x: number,
 *     min_x: number,
 *     max_z: number,
 *     min_z: number
 *     max_y: number,
 *     min_y: number,
 * } | null}
 */
export function check_player_chunk_collision(chunks, px, py, pz, crouch) {
    const p_max_x = px + PLAYER_HIT_X / 2;
    const p_min_x = px - PLAYER_HIT_X / 2;
    
    const p_min_y = py;
    
    const p_max_z = pz + PLAYER_HIT_Z / 2;
    const p_min_z = pz - PLAYER_HIT_Z / 2;
    
    for (const c of chunks.values()) {
        if (
            c.x > p_max_x ||
            c.x + CHUNK_SIZE_X < p_min_x ||
            c.z > p_max_z ||
            c.z + CHUNK_SIZE_Z < p_min_z
        ) {
            continue;
        }

        for (let x = 0; x < CHUNK_SIZE_X; x++) {
            for (let y = 0; y < CHUNK_SIZE_Y; y++) {
                for (let z = 0; z < CHUNK_SIZE_Z; z++) {
                    if (c.map[x][y][z].type === 0) {
                        continue;
                    }

                    const b_max_x = c.x + x + 1;
                    const b_min_x = c.x + x;
                    const b_max_z = c.z + z + 1;
                    const b_min_z = c.z + z;
                    const b_max_y = y + 1;
                    const b_min_y = y;

                    if (check_AABB_collision({ pos: { x: p_min_x, y: p_min_y, z: p_min_z }, scale: { x: PLAYER_HIT_X, y: (!crouch ? PLAYER_HIT_Y : PLAYER_HIT_Y_CROUCH), z: PLAYER_HIT_Z } }, { pos: { x: b_min_x, y: b_min_y, z: b_min_z }, scale: { x: 1, y: 1, z: 1 } })) {
                        return {
                            max_x: b_max_x,
                            min_x: b_min_x,
                            max_z: b_max_z,
                            min_z: b_min_z,
                            max_y: b_max_y,
                            min_y: b_min_y
                        };
                    }
                }
            }
        }
    }
    
    return null;
}

/**
 * @param {Map<string, Chunk>} chunks
 * @param {number} px
 * @param {number} py
 * @param {number} pz
 * @param {boolean} crouch
 * @returns {boolean}
 */
export function is_on_ground(chunks, px, py, pz, crouch) {
    return (check_player_chunk_collision(
        chunks,
        px,
        py - 0.01,
        pz,
        crouch
    ) !== null);
}

/**
 * @param {number} px
 * @param {number} py
 * @param {number} pz
 * @param {Map<ID, Player>} players
 * @param {"red" | "blue"} team
 * @returns {ID | null}
 */
export function check_point_player_collision(px, py, pz, players, team) {
    for (const p of players.values()) {
        if (p.team === team || p.dead) {
            continue;
        }

        if (
            px >= p.pos.x - PLAYER_HIT_X / 2 &&
            px <= p.pos.x + PLAYER_HIT_X / 2 &&
            py >= p.pos.y &&
            py <= p.pos.y + (p.crouch ? PLAYER_HIT_Y_CROUCH : PLAYER_HIT_Y) &&
            pz >= p.pos.z - PLAYER_HIT_Z / 2 &&
            pz <= p.pos.z + PLAYER_HIT_Z / 2
        ) {
            return p.id;
        }
    }
    return null;
}

/**
 * @param {Map<string, Chunk>} chunks
 * @param {Vec3} pos
 * @returns{{
 *     max_x: number,
 *     min_x: number,
 *     max_z: number,
 *     min_z: number
 *     max_y: number,
 *     min_y: number,
 * } | null}
 */
export function check_bomb_chunk_collision(chunks, pos) {
    const bomb_max_x = pos.x + 1;
    const bomb_min_x = pos.x;
    const bomb_max_y = pos.y + 1;
    const bomb_min_y = pos.y;
    const bomb_max_z = pos.z + 1;
    const bomb_min_z = pos.z;
    
    for (const c of chunks.values()) {
        if (
            c.x > bomb_max_x ||
            c.x + CHUNK_SIZE_X < bomb_min_x ||
            c.z > bomb_max_z ||
            c.z + CHUNK_SIZE_Z < bomb_min_z
        ) {
            continue;
        }

        for (let x = 0; x < CHUNK_SIZE_X; x++) {
            for (let y = 0; y < CHUNK_SIZE_Y; y++) {
                for (let z = 0; z < CHUNK_SIZE_Z; z++) {
                    //
                }
            }
        }
    }
}
