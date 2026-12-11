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

/** @import { Vec3, Block } from "./types.js" */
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
        this.is_exploding = false;
    }

    /**
     * @param {number} frame
     * @param {number} delta_time
     * @param {Map<string, Chunk>} chunks
     */
    update(frame, delta_time, chunks) {
        if (frame >= this.placed_time + this.fuse_time) {
            this.is_exploding = true;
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
