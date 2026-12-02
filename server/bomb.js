import {
    BOMB_DISTANCE,
    BOMB_FUSE_TIME,
    GRAVITY,
    CHUNK_SIZE_X,
    CHUNK_SIZE_Y,
    CHUNK_SIZE_Z
} from "./config.js";
import { get_chunk_key, parse_chunk_key } from "./chunk.js";
import { check_bomb_chunk_collision } from "./collision.js";

/** @import { Vec3, Block } from "./types.js" */
/** @import { Chunk } from "./chunk.js" */


export class Bomb {
    constructor(pos, frame) {
        pos = structuredClone(pos);
        this.pos = pos;
        this.velocity = {
            x: 0,
            y: 1,
            z: 0
        };
        this.t = frame;
    }

    /**
     * @param {number} frame
     * @param {number} delta_time
     * @param {Map<string, Chunk>} chunks
     */
    update(frame, delta_time, chunks) {
        if (frame >= this.t + BOMB_FUSE_TIME) {
            //
        } else {
            const c_x = check_bomb_chunk_collision(
                chunks,
                {
                    x: this.pos.x + this.velocity.x * delta_time,
                    y: this.pos.y,
                    z: this.pos.z
                }
            );
            
            if (!c_x) {
                this.pos.x += this.velocity.x * delta_time;
            }
            
            const c_z = check_bomb_chunk_collision(
                chunks,
                {
                    x: this.pos.x,
                    y: this.pos.y,
                    z: this.pos.z + this.velocity.z * delta_time
                }
            );
            
            if (!c_z) {
                this.pos.z += this.velocity.z * delta_time;
            }

            const c_y = check_bomb_chunk_collision(
                chunks,
                {
                    x: this.pos.x,
                    y: this.pos.y + this.velocity.y * delta_time,
                    z: this.pos.z
                }
            );
                
            if (!c_y) {
                this.pos.y += this.velocity.y * delta_time;
            }

            this.velocity.y -= GRAVITY * delta_time;
        }
    }
}

/**
 * @param{Map<string, Chunk>>} chunks
 * @param {string} chunk_key
 * @param {Vec3} local_pos
 * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
 */
export function explode_bomb(chunks, chunk_key, bomb_pos, changed_blocks) {
    const { x: lcx, z: lcz } = parse_chunk_key(chunk_key);
    const wx = bomb_pos.x + lcx * CHUNK_SIZE_X;
    const wy = bomb_pos.y;
    const wz = bomb_pos.z + lcz * CHUNK_SIZE_Z;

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
                    target.set_block(0, 0, lx, y, lz);

                    changed_blocks.push({ key: c_key, pos: { x: lx, y: y, z: lz }, block: { type: 0, stage: 0 } });
                }
            }
        }
    }
}
