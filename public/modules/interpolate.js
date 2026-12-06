//@ts-check

import { SERVER_FPS } from "./config.js";

/** @import { Player, Bomb } from "./types.js" */

/**
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number} 
 */
function lerp(a, b, t) {
    return a + (b - a) * t;
}

/**
 * @param {number} now performance.now()
 * @param {Array<{ received_at: number, players: Array<Player> }>} snapshots
 * @param {Array<Player>} players
 * @returns {Array<Player>}
 */
export function get_interpolated_players_array(now, snapshots, players) {
    if (snapshots.length === 0) {
        return Array.from(players.values());
    }

    const render_time = now - (1000 / SERVER_FPS);

    let previous = snapshots[0];
    let next = snapshots[snapshots.length - 1];
    for (let i = 0; i < snapshots.length - 1; i++) {
        if (
            snapshots[i].received_at <= render_time &&
            render_time <= snapshots[i + 1].received_at
        ) {
            previous = snapshots[i];
            next = snapshots[i + 1];
            break;
        }
    }

    const duration = next.received_at - previous.received_at;
    const alpha = (duration <= 0 ? 0 : Math.max(0, Math.min(1, (render_time - previous.received_at) / duration)));
    const previous_players = new Map(
        previous.players.map((p) => {
            return [p.id, p];
        })
    );

    return next.players.map((next_p) => {
        const previous_p = previous_players.get(next_p.id);

        if (!previous_p) {
            return next_p;
        }

        return {
            ...next_p,
            pos: {
                x: lerp(previous_p.pos.x, next_p.pos.x, alpha),
                y: lerp(previous_p.pos.y, next_p.pos.y, alpha),
                z: lerp(previous_p.pos.z, next_p.pos.z, alpha)
            },
            rot: {
                x: lerp(previous_p.rot.x, next_p.rot.x, alpha),
                y: lerp(previous_p.rot.y, next_p.rot.y, alpha),
                z: lerp(previous_p.rot.z, next_p.rot.z, alpha),
            }
        };
    });
}

/**
 * @param {number} now performance.now()
 * @param {Array<{ received_at: number, bombs: Array<Bomb> }>} snapshots
 * @param {Array<Bomb>} bombs
 * @returns {Array<Bomb>}
 */
export function get_interpolated_bombs_array(now, snapshots, bombs) {
    if (snapshots.length === 0) {
        return bombs;
    }

    const render_time = now - (1000 / SERVER_FPS);

    let previous = snapshots[0];
    let next = snapshots[snapshots.length - 1];
    for (let i = 0; i < snapshots.length - 1; i++) {
        if (
            snapshots[i].received_at <= render_time &&
            render_time <= snapshots[i + 1].received_at
        ) {
            previous = snapshots[i];
            next = snapshots[i + 1];
            break;
        }
    }

    const duration = next.received_at - previous.received_at;
    const alpha = (duration <= 0 ? 0 : Math.max(0, Math.min(1, (render_time - previous.received_at) / duration)));

    return next.bombs.map((next_b) => {
        const previous_b = previous.bombs.find((b) => {
            return (b.id === next_b.id);
        });

        if (previous_b === undefined) {
            return next_b;
        }

        return {
            ...next_b,
            pos: {
                x: lerp(previous_b.pos.x, next_b.pos.x, alpha),
                y: lerp(previous_b.pos.y, next_b.pos.y, alpha),
                z: lerp(previous_b.pos.z, next_b.pos.z, alpha)
            }
        };
    });
}