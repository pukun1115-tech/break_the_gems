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
 * @param {{ pos: [number, number, number], scale: [number, number, number] }} s
 * @param {{ pos: [number, number, number], scale: [number, number, number] }} t
 * @returns {boolean}
 */
export function check_AABB_collision(s, t) {
    const s_max = {
        x: s.pos[0] + s.scale.[0],
        y: s.pos.[1] + s.scale.[1],
        z: s.pos.[2] + s.scale.[2]
    };
    const s_min = {
        x: s.pos.[0],
        y: s.pos.[1],
        z: s.pos.[2]
    };
    
    const t_max = {
        x: t.pos.[0] + t.scale.[0],
        y: t.pos.[1] + t.scale.[1],
        z: t.pos.[2] + t.scale.[2]
    };
    const t_min = {
        x: t.pos.[0],
        y: t.pos.[1],
        z: t.pos.[2]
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
    const p_height = (!crouch ? PLAYER_HIT_Y : PLAYER_HIT_Y_CROUCH);
    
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

                    if (check_AABB_collision({ pos: [p_min_x, p_min_y, p_min_z], scale: [PLAYER_HIT_X, p_height, PLAYER_HIT_Z] }, { pos: [b_min_x, b_min_y, b_min_z], scale: [1, 1, 1] })) {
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
                    if (c.map[x][y][z].type === 0) {
                        continue;
                    }

                    const block_max_x = x + 1 + c.x;
                    const block_min_x = x + c.x;
                    
                    const block_max_z = z + 1 + c.z;
                    const block_min_z = z + c.z;
                    
                    const block_max_y = y + 1;
                    const block_min_y = y;

                    if (check_AABB_collision({ pos: [bomb_min_x, bomb_min_y, bomb_min_z], scale: [1, 1, 1] }, { pos: [block_min_x, block_min_y, block_min_z], scale: [1, 1, 1] })) {
                        return {
                            max_x: block_max_x,
                            min_x: block_min_x,
                            max_z: block_max_z,
                            min_z: block_min_z,
                            max_y: block_max_y,
                            min_y: block_min_y
                        };
                    }
                }
            }
        }
    }

    return null;
}
