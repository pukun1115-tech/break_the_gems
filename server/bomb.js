//@ts-check

import {
    SERVER_FPS,
    BOMB_DISTANCE,
    GRAVITY,
    CHUNK_SIZE_X,
    CHUNK_SIZE_Y,
    CHUNK_SIZE_Z
} from "./config.js";
import { get_chunk_key, parse_chunk_key } from "./chunk.js";
import { check_bomb_chunk_collision } from "./collision.js";

/** @import { ID, Player, Vec3, Block } from "./types.js" */
/** @import { Chunk } from "./chunk.js" */

let bomb_id = 0;

export class Bomb {
    /**
     * @param {Vec3} pos
     * @param {number} frame
     * @param {number} fuse_time
     */
    constructor(pos, frame, fuse_time) {
        this.id = bomb_id;
        bomb_id++;

        pos = structuredClone(pos);
        this.pos = pos;
        this.velocity = {
            x: ((Math.random() * 2) - 1) * 0.5,
            y: 4,
            z: ((Math.random() * 2) - 1) * 0.5
        };
        this.placed_time = frame;
        this.fuse_time = fuse_time;
        this.is_exploded = false;
    }

    /**
     * @param {number} frame
     * @param {number} delta_time
     * @param {Map<string, Chunk>} chunks
     * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
     * @param {Set<Bomb>} bombs
     * @param {Map<ID, Player>} players
     */
    update(frame, delta_time, chunks, changed_blocks, bombs, players) {
        if (frame >= this.placed_time + this.fuse_time) {
            this.is_exploded = true;
            explode_bomb(chunks, this.pos, changed_blocks, bombs, frame, players);
        } else {
            const c_x = check_bomb_chunk_collision(
                chunks,
                {
                    x: this.pos.x + this.velocity.x * delta_time,
                    y: this.pos.y,
                    z: this.pos.z
                }
            );

            if (c_x) {
                this.velocity.x = 0;
            } else {
                this.pos.x += this.velocity.x * delta_time;
            }

            this.velocity.x *= 0.999;

            const c_z = check_bomb_chunk_collision(
                chunks,
                {
                    x: this.pos.x,
                    y: this.pos.y,
                    z: this.pos.z + this.velocity.z * delta_time
                }
            );

            if (c_z) {
                this.velocity.z = 0;
            } else {
                this.pos.z += this.velocity.z * delta_time;
            }

            this.velocity.z *= 0.999;

            const c_y = check_bomb_chunk_collision(
                chunks,
                {
                    x: this.pos.x,
                    y: this.pos.y + this.velocity.y * delta_time,
                    z: this.pos.z
                }
            );

            if (c_y) {
                this.velocity.y = 0;
            } else {
                this.pos.y += this.velocity.y * delta_time;
            }

            this.velocity.y -= GRAVITY * delta_time;
        }
    }
}

/**
 * @param {Map<string, Chunk>} chunks
 * @param {Vec3} bomb_pos
 * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
 * @param {Set<Bomb>} bombs
 * @param {number} frame
 * @param {Map<ID, Player>} players
 */
function explode_bomb(chunks, bomb_pos, changed_blocks, bombs, frame, players) {
    const wx = bomb_pos.x;
    const wy = bomb_pos.y;
    const wz = bomb_pos.z;

    for (let x = Math.floor(wx - BOMB_DISTANCE); x <= Math.ceil(wx + BOMB_DISTANCE); x++) {
        const dx = x - wx;
        for (let y = Math.floor(wy - BOMB_DISTANCE); y <= Math.ceil(wy + BOMB_DISTANCE); y++) {
            const dy = y - wy;
            if (y < 0 || y >= CHUNK_SIZE_Y) {
                continue;
            }
            for (let z = Math.floor(wz - BOMB_DISTANCE); z <= Math.ceil(wz + BOMB_DISTANCE); z++) {
                const dz = z - wz;

                const dist = dx * dx + dy * dy + dz * dz;

                if (dist <= BOMB_DISTANCE * BOMB_DISTANCE) {
                    const cx = Math.floor(x / CHUNK_SIZE_X);
                    const cz = Math.floor(z / CHUNK_SIZE_Z);
                    const c_key = get_chunk_key(cx, cz);

                    const target = chunks.get(c_key);
                    if (target === undefined) {
                        continue;
                    }

                    const lx = x - cx * CHUNK_SIZE_X;
                    const lz = z - cz * CHUNK_SIZE_Z;
                    if (
                        target.map[lx][y][lz].type === 0 ||
                        target.map[lx][y][lz].type === 1 ||
                        target.map[lx][y][lz].type === 3 ||
                        target.map[lx][y][lz].type === 5
                    ) {
                        continue;
                    }

                    if (target.map[lx][y][lz].type === 7) {
                        const b = new Bomb({ x: x, y: y, z: z }, frame, 1 * SERVER_FPS);
                        bombs.add(b);
                    }

                    target.set_block(0, 0, lx, y, lz);

                    changed_blocks.push({ key: c_key, pos: { x: lx, y: y, z: lz }, block: { type: 0, stage: 0 } });
                }
            }
        }
    }

    for (const b of bombs) {
        const dx = b.pos.x - bomb_pos.x;
        const dy = b.pos.y - bomb_pos.y;
        const dz = b.pos.z - bomb_pos.z;

        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist === 0) {
            continue;
        }

        if (dist <= BOMB_DISTANCE) {
            const t = dist / BOMB_DISTANCE;
            const normalized_x = dx / dist;
            const normalized_y = dy / dist;
            const normalized_z = dz / dist;
            b.velocity.x += Math.max(-64, Math.min(64, 128 * normalized_x * (1 - t) * (1 - t)));
            b.velocity.y += Math.max(-64, Math.min(64, 128 * normalized_y * (1 - t) * (1 - t)));
            b.velocity.z += Math.max(-64, Math.min(64, 128 * normalized_z * (1 - t) * (1 - t)));
        }
    }
}
