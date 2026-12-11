//@ts-check

import { Chunk, create_initial_chunks, get_chunk_key, parse_chunk_key } from "./chunk.js";
import { Bomb } from "./bomb.js";
import { send_text_frame } from "./connection/socket.js";
import {
    SERVER_FPS,
    MATCH_TIME,
    MATCH_WAITING_TIME,

    GRAVITY,
    COLLISION_EPSILON,

    PLAYER_HIT_X,
    PLAYER_HIT_Z,
    PLAYER_HIT_Y,

    PLAYER_EYE_Y_CROUCH,
    PLAYER_EYE_Y,

    PLAYER_MOVE_SPEED,
    PLAYER_JUMP_HEIGHT,

    BREAK_COOLDOWN,
    PLACE_COOLDOWN,
    ATTACK_COOLDOWN,
    BREAK_GEM_COOLDOWN,
    SUPER_BREAK_COOLDOWN,
    RESPAWN_COOLDOWN,
    BOMB_COOLDOWN,
    CHUNK_SIZE_X,
    CHUNK_SIZE_Y,
    CHUNK_SIZE_Z,
    BOMB_DISTANCE
} from "./config.js";
import { check_player_chunk_collision, is_on_ground } from "./collision.js";
import { deg2rad } from "./rotation.js";
import { find_target, break_block, place_block } from "./break_place_block.js";

/** @import { WebSocket, Vec3, Block, ID, Player, PlayerInput, PlayerState } from "./types.js" */

export class Game {
    static frame = 0;
    static remaining_time = MATCH_TIME;
    static wait_remaining_time = 0;
    static is_match_finished = false;

    /** @type {Map<ID, Player>} */
    static players = new Map();

    /** @type {Map<ID, PlayerInput>} */
    static player_inputs = new Map();

    /** @type {Map<ID, PlayerState>} */
    static players_states = new Map();

    /** @type {Map<ID, WebSocket>} */
    static sockets_by_id = new Map();
    /** @type {Map<WebSocket, ID>} */
    static ids_by_socket = new Map();

    /** @type {Map<string, Chunk>} */
    static chunks = new Map();

    /** @type {Set<{ pos: Vec3, rot: Vec3 }>} */
    static super_break = new Set();

    /** @type {Map<ID, number>} */
    static time_of_death = new Map();

    /** @type {{ red: number, blue: number }} */
    static player_count = {
        red: 0,
        blue: 0
    };

    /** @type {{ red: number, blue: number }} */
    static team_point = {
        red: 8,
        blue: 8
    };

    /** @type {Set<Bomb>} */
    static bombs = new Set();

    static init_chunks() {
        Game.chunks = create_initial_chunks();
    }

    /**
     * @param {number} length
     * @returns {ID}
     */
    static create_player_id(length) {
        const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
        while (true) {
            let t = "";
            for (let i = 0; i < length; i++) {
                t += chars.charAt(Math.floor(Math.random() * chars.length));
            }

            const id = t.charAt(0).toUpperCase() + t.slice(1);

            if (!Game.sockets_by_id.has(id)) {
                return id;
            }
        }
    }

    /**
     * @param {ID} id
     * @param {"red" | "blue"} team
     * @returns {Player}
     */
    static set_initial_player(id, team) {
        const p = {
            id: id,
            hp: 100,
            team: team,
            crouch: false,
            dead: false,
            pos: (team === "red" ? { x: 1.5, y: 16, z: 1.5 } : { x: 30.5, y: 16, z: 30.5 }),
            rot: (team === "red" ? { x: 0, y: 45, z: 0 } : { x: 0, y: -135, z: 0 }),
            animation: { walking: false, hit: false }
        };
        Game.players.set(id, p);
        return p;
    }

    /**
     * @param {ID} id
     */
    static set_initial_player_input(id) {
        Game.player_inputs.set(id, {
            key: {},
            mouse: {
                left_click: false,
                right_click: false
            }
        });
    }

    /**
     * @param {ID} id
     */
    static set_initial_player_state(id) {
        Game.players_states.set(id, {
            break_time: Game.frame - BREAK_COOLDOWN,
            break_gem_time: Game.frame - BREAK_GEM_COOLDOWN,
            place_time: Game.frame - PLACE_COOLDOWN,
            attack_time: Game.frame - ATTACK_COOLDOWN,
            velocity_y: 0,
            velocity: { x: 0, y: 0, z: 0 },
            super_break_time: Game.frame - SUPER_BREAK_COOLDOWN,
            died_time: Game.frame - RESPAWN_COOLDOWN,
            bomb_time: Game.frame - BOMB_COOLDOWN
        });
    }

    /**
     * @param {WebSocket} socket
     * @param {ID} id
     */
    static add_player(socket, id) {
        Game.sockets_by_id.set(id, socket);
        Game.ids_by_socket.set(socket, id);

        const c = Game.player_count;
        const team = (c.red === c.blue ? (Math.random() > 0.5 ? "red" : "blue") : (c.red > c.blue ? "blue" : "red"));
        Game.player_count[team]++;

        const player = Game.set_initial_player(id, team);
        Game.set_initial_player_input(id);
        Game.set_initial_player_state(id);

        send_text_frame(socket, JSON.stringify({
            type: "init",
            id: id,
            rem_tm: Game.remaining_time,
            players: Array.from(Game.players.values()),
            team_point: Game.team_point,
            chunks: Object.fromEntries(
                Array.from(Game.chunks, ([key, c]) => {
                    return [key, c.map];
                })
            )
        }));

        send_text_frame(socket, JSON.stringify({
            type: "set_rot",
            r: player.rot
        }));

        Game.broadcast(JSON.stringify({ type: "player_joined", id: id }));
    }

    /**
     * @param {WebSocket} socket
     */
    static remove_player(socket) {
        const id = Game.ids_by_socket.get(socket);
        Game.ids_by_socket.delete(socket);
        if (id === undefined) {
            return;
        }

        Game.sockets_by_id.delete(id);

        Game.players.delete(id);
        Game.player_inputs.delete(id);
        Game.players_states.delete(id);

        Game.time_of_death.delete(id);

        Game.broadcast(JSON.stringify({ type: "player_left", id: id }));

        const player = Game.players.get(id);
        if (player === undefined) {
            return;
        }

        Game.player_count[player.team]--;
    }

    /**
     * @param {ID} id
     * @param {number} amount
     */
    static add_player_hp(id, amount) {
        const p = Game.players.get(id);
        if (p === undefined) {
            return;
        }

        p.hp = Math.max(Math.min(p.hp + amount, 100), 0);
        if (p.hp === 0) {
            p.dead = true;
            const socket = Game.sockets_by_id.get(id);
            if (socket !== undefined) {
                send_text_frame(socket, JSON.stringify({
                    type: "died"
                }));
            }
            Game.time_of_death.set(id, Game.frame);
        }
    }

    /**
     * @param {Player} player
     * @param {PlayerInput} input
     * @param {PlayerState} state
     * @param {number} delta_time
     */
    static update_player_pos_xz(player, input, state, delta_time) {
        const cosy = Math.cos(deg2rad(player.rot.y));
        const siny = Math.sin(deg2rad(player.rot.y));

        let move_x = 0;
        let move_z = 0;

        if (input.key["KeyW"] === 1) { move_z += 1; }
        if (input.key["KeyS"] === 1) { move_z += -1; }
        if (input.key["KeyD"] === 1) { move_x += 1; }
        if (input.key["KeyA"] === 1) { move_x += -1; }

        const length = Math.hypot(move_x, move_z);
        if (length > 0) {
            move_x /= length;
            move_z /= length;
        }

        const a = 0.1;

        const vx = a * (move_z * siny + move_x * cosy);
        const vz = a * (move_z * cosy - move_x * siny);

        const max_x = PLAYER_MOVE_SPEED * siny;
        const sign_x = Math.sign(max_x);
        if (Math.abs(state.velocity.x) <= Math.abs(max_x)) {
            if (vx * sign_x > 0) {
                state.velocity.x = Math.min(max_x, state.velocity.x + vx);
            } else if (vx * sign_x < 0) {
                state.velocity.x = Math.max(-max_x, state.velocity.x + vx);
            }
        }

        const max_z = PLAYER_MOVE_SPEED * cosy;
        const sign_z = Math.sign(max_z);
        if (Math.abs(state.velocity.z) <= Math.abs(max_z)) {
            if (vz * sign_z > 0) {
                state.velocity.z = Math.min(max_z, state.velocity.z + vz);
            } else if (vz * sign_z < 0) {
                state.velocity.z = Math.max(-max_z, state.velocity.z + vz);
            }
        }

        const mx = state.velocity.x * delta_time;

        const collision_x = check_player_chunk_collision(
            Game.chunks,
            {
                x: player.pos.x + mx,
                y: player.pos.y,
                z: player.pos.z
            },
            player.crouch
        );

        if (collision_x === null) {
            player.pos.x += mx;
        } else {
            if (mx > 0) {
                player.pos.x = collision_x.min_x - PLAYER_HIT_X / 2 - COLLISION_EPSILON;
            } else if (mx < 0) {
                player.pos.x = collision_x.max_x + PLAYER_HIT_X / 2 + COLLISION_EPSILON;
            }
        }

        const mz = state.velocity.z * delta_time;

        const collision_z = check_player_chunk_collision(
            Game.chunks,
            {
                x: player.pos.x,
                y: player.pos.y,
                z: player.pos.z + mz
            },
            player.crouch
        );

        if (collision_z === null) {
            player.pos.z += mz;
        } else {
            if (mz > 0) {
                player.pos.z = collision_z.min_z - PLAYER_HIT_Z / 2 - COLLISION_EPSILON;
            } else if (mz < 0) {
                player.pos.z = collision_z.max_z + PLAYER_HIT_Z / 2 + COLLISION_EPSILON;
            }
        }
    }

    /**
     * @param {Player} player
     * @param {PlayerInput} input
     * @param {PlayerState} state
     * @param {number} delta_time
     */
    static update_player_pos_y(player, input, state, delta_time) {
        if (player.crouch && input.key["KeyC"] !== 1) {
            if (
                check_player_chunk_collision(
                    Game.chunks,
                    player.pos,
                    false
                ) === null
            ) {
                player.crouch = false;
            }
        } else {
            player.crouch = (input.key["KeyC"] === 1);
        }

        state.velocity_y -= GRAVITY * delta_time;

        if (is_on_ground(Game.chunks, player.pos, player.crouch)) {
            state.velocity_y = 0;

            if (input.key["Space"] === 1) {
                state.velocity_y = Math.sqrt(2 * GRAVITY * PLAYER_JUMP_HEIGHT);
            }
        }

        let sign = Math.sign(state.velocity_y * delta_time);
        let remaining = state.velocity_y * delta_time;
        while (sign * remaining > 0) {
            const step = sign * Math.min(Math.abs(remaining), 0.1);
            remaining -= step;

            const collision_y = check_player_chunk_collision(
                Game.chunks,
                {
                    x: player.pos.x,
                    y: player.pos.y + step,
                    z: player.pos.z
                },
                player.crouch
            );

            if (collision_y === null) {
                player.pos.y += step;
            } else {
                if (sign > 0) {
                    player.pos.y = collision_y.min_y - PLAYER_HIT_Y - COLLISION_EPSILON;
                } else if (sign < 0) {
                    player.pos.y = collision_y.max_y + COLLISION_EPSILON;
                }
                state.velocity_y = 0;
                break;
            }
        }
    }

    /**
     * @param {Player} player
     * @param {PlayerInput} input
     */
    static update_player_animation(player, input) {
        player.animation.walking = (
            input.key["KeyW"] === 1 ||
            input.key["KeyA"] === 1 ||
            input.key["KeyS"] === 1 ||
            input.key["KeyD"] === 1
        );

        player.animation.hit = input.mouse.left_click;
    }

    /**
     * @param {Player} player
     * @param {PlayerState} state
     * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
     */
    static update_player_mouse_click_left(player, state, changed_blocks) {
        const socket = Game.sockets_by_id.get(player.id);
        if (socket === undefined) {
            return;
        }

        const can_break = (state.break_time + BREAK_COOLDOWN <= Game.frame);
        const can_break_gem = (state.break_gem_time + BREAK_GEM_COOLDOWN <= Game.frame);
        const can_attack = (state.attack_time + ATTACK_COOLDOWN <= Game.frame);

        const eye = structuredClone({ pos: player.pos, rot: player.rot });
        eye.pos.y += (player.crouch ? PLAYER_EYE_Y_CROUCH : PLAYER_EYE_Y);

        const target = find_target(Game.chunks, eye, player.team, Game.players, 4, 2);
        if (target === null) {
            return;
        }

        if (can_attack && target.type === "hit") {
            state.attack_time = Game.frame;

            Game.add_player_hp(target.id, -20);
            send_text_frame(socket, JSON.stringify({ type: "attack" }));
        } else if (target.type === "break_block") {
            if (target.block.type === 0) {
                return;
            }

            if (
                can_break &&
                (target.block.type !== 3 && target.block.type !== 5)
            ) {
                if (target.block.type === 7) {
                    //add bomb
                    const result = break_block(target.chunk_key, target.pos, Game.chunks, 8);
                    if (result !== null) {
                        changed_blocks.push({ key: result.chunk_key, pos: result.pos, block: result.block });
                    }

                    const { x: cx, z: cz } = parse_chunk_key(target.chunk_key);
                    const wx = cx * CHUNK_SIZE_X + target.pos.x;
                    const wz = cz * CHUNK_SIZE_Z + target.pos.z;

                    const b = new Bomb({ x: wx, y: target.pos.y, z: wz }, Game.frame, 2 * SERVER_FPS);
                    Game.bombs.add(b);
                } else {
                    const result = break_block(target.chunk_key, target.pos, Game.chunks, 1);
                    if (result !== null) {
                        state.break_time = Game.frame;

                        changed_blocks.push({ key: result.chunk_key, pos: result.pos, block: result.block });
                    }
                }
            } else if (
                can_break_gem &&
                (
                    (player.team === "red" && target.block.type === 5) ||
                    (player.team === "blue" && target.block.type === 3)
                )
            ) {
                const result = break_block(target.chunk_key, target.pos, Game.chunks, 1);
                if (result !== null) {
                    state.break_gem_time = Game.frame;

                    changed_blocks.push({ key: result.chunk_key, pos: result.pos, block: result.block });

                    if (result.block.type === 0) {
                        if (player.team === "red") {
                            Game.team_point.blue--;
                        } else {
                            Game.team_point.red--;
                        }

                        Game.broadcast(JSON.stringify({
                            type: "update_tp",
                            tp: Game.team_point
                        }));
                    }
                }
            }
        }
    }

    /**
     * @param {Player} player
     * @param {PlayerState} state
     * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
     */
    static update_player_mouse_click_right(player, state, changed_blocks) {
        if (state.place_time + PLACE_COOLDOWN <= Game.frame) {
            const result = place_block(Game.chunks, Game.players, player, (player.team === "red" ? 2 : 4));
            if (result !== null) {
                state.place_time = Game.frame;
                changed_blocks.push({ key: result.chunk_key, pos: result.pos, block: result.block });
            }
        }
    }

    /**
     * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
     */
    static update_super_break(changed_blocks) {
        const n = 4;
        for (const s of Game.super_break) {
            for (let i = 0; i < n; i++) {
                const target = find_target(Game.chunks, s, null, null, 16, 0);
                if (target === null) {
                    Game.super_break.delete(s);
                    break;
                }
                if (target.type === "hit") {
                    continue;
                }

                if (
                    (target.block.type === 1 || target.block.type === 3 || target.block.type === 5)
                ) {
                    Game.super_break.delete(s);
                    break;
                }

                const result = break_block(target.chunk_key, target.pos, Game.chunks, 8);
                if (result !== null) {
                    changed_blocks.push({ key: result.chunk_key, pos: result.pos, block: result.block });
                }
            }
        }
    }

    static update_the_dead() {
        for (const id of Game.time_of_death.keys()) {
            const player = Game.players.get(id);
            const socket = Game.sockets_by_id.get(id);
            const time_of_death = Game.time_of_death.get(id);
            if (
                player === undefined ||
                socket === undefined ||
                time_of_death === undefined
            ) {
                continue;
            }

            if (time_of_death + RESPAWN_COOLDOWN <= Game.frame) {
                Game.set_initial_player(id, player.team);
                Game.time_of_death.delete(id);

                send_text_frame(socket, JSON.stringify({
                    type: "set_rot",
                    r: player.rot
                }));
                send_text_frame(socket, JSON.stringify({
                    type: "respawn"
                }));
            } else if ((Game.frame - time_of_death) % SERVER_FPS === 0) {
                send_text_frame(socket, JSON.stringify({
                    type: "up_rt",
                    t: (RESPAWN_COOLDOWN - (Game.frame - time_of_death)) / SERVER_FPS
                }));
            }
        }
    }

    /**
     * @param {number} delta_time
     * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
     */
    static update_bombs(delta_time, changed_blocks) {
        for (const b of Game.bombs) {
            b.update(Game.frame, delta_time, Game.chunks);
            if (b.is_exploding) {
                Game.explode_bomb(b.pos, changed_blocks);
                Game.bombs.delete(b);
            }
        }
    }

    /**
     * @param {Vec3} pos
     * @param {Array<{ key: string, pos: Vec3, block: Block }>} changed_blocks
     */
    static explode_bomb(pos, changed_blocks) {
        const wx = pos.x;
        const wy = pos.y;
        const wz = pos.z;

        for (let x = Math.floor(wx - BOMB_DISTANCE); x <= Math.ceil(wx + BOMB_DISTANCE); x++) {
            const dx = x - wx;
            for (let y = Math.floor(wy - BOMB_DISTANCE); y <= Math.ceil(wy + BOMB_DISTANCE); y++) {
                if (y < 0 || y >= CHUNK_SIZE_Y) {
                    continue;
                }
                const dy = y - wy;
                for (let z = Math.floor(wz - BOMB_DISTANCE); z <= Math.ceil(wz + BOMB_DISTANCE); z++) {
                    const dz = z - wz;

                    const dist = dx * dx + dy * dy + dz * dz;

                    if (dist <= BOMB_DISTANCE * BOMB_DISTANCE) {
                        const cx = Math.floor(x / CHUNK_SIZE_X);
                        const cz = Math.floor(z / CHUNK_SIZE_Z);
                        const c_key = get_chunk_key(cx, cz);

                        const target = Game.chunks.get(c_key);
                        if (target === undefined) {
                            continue;
                        }

                        const lx = x - target.x;
                        const lz = z - target.z;
                        if (
                            target.map[lx][y][lz].type === 0 ||
                            target.map[lx][y][lz].type === 1 ||
                            target.map[lx][y][lz].type === 3 ||
                            target.map[lx][y][lz].type === 5
                        ) {
                            continue;
                        }

                        if (target.map[lx][y][lz].type === 7) {
                            const b = new Bomb({ x: x, y: y, z: z }, Game.frame, (Math.random() + 1) * 0.5 * SERVER_FPS);
                            Game.bombs.add(b);
                        }

                        target.set_block(0, 0, lx, y, lz);

                        changed_blocks.push({ key: c_key, pos: { x: lx, y: y, z: lz }, block: { type: 0, stage: 0 } });
                    }
                }
            }
        }

        for (const b of Game.bombs) {
            const dx = b.pos.x - pos.x;
            const dy = b.pos.y - pos.y;
            const dz = b.pos.z - pos.z;

            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (dist === 0) {
                continue;
            }

            if (Math.abs(dist) <= BOMB_DISTANCE) {
                const t = dist / BOMB_DISTANCE;
                const normalized_x = dx / dist;
                const normalized_y = dy / dist;
                const normalized_z = dz / dist;
                const power = 64 * (1 - t);
                b.velocity.x += normalized_x * power;
                b.velocity.y += normalized_y * power;
                b.velocity.z += normalized_z * power;
            }
        }

        for (const player of Game.players.values()) {
            const dx = player.pos.x - pos.x;
            const dy = player.pos.y - pos.y;
            const dz = player.pos.z - pos.z;

            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (dist === 0) {
                continue;
            }
            //
        }
    }

    static get_winner() {
        return (Game.team_point.red === Game.team_point.blue ? "draw" : (Game.team_point.red > Game.team_point.blue ? "red" : "blue"));
    }

    static check_match_state() {
        if (!Game.is_match_finished) {
            if (Game.team_point.red === 0 || Game.team_point.blue === 0) {
                Game.is_match_finished = true;
                Game.wait_remaining_time = MATCH_WAITING_TIME;

                Game.broadcast(JSON.stringify({
                    type: "finish",
                    r: Game.get_winner()
                }));
            } else if (Game.remaining_time <= 0) {
                Game.is_match_finished = true;
                Game.wait_remaining_time = MATCH_WAITING_TIME;
                Game.broadcast(JSON.stringify({
                    type: "finish",
                    r: Game.get_winner()
                }));
            } else {
                Game.broadcast(JSON.stringify({
                    type: "update_rem_tm",
                    t: Game.remaining_time
                }));
            }
        } else {
            if (Game.wait_remaining_time <= 0) {
                //start new match

                //reset game data
                Game.player_count = {
                    red: 0,
                    blue: 0
                };

                Game.team_point = {
                    red: 8,
                    blue: 8
                };
                Game.broadcast(JSON.stringify({
                    type: "update_tp",
                    tp: Game.team_point
                }));

                //reset players
                Game.players.clear();
                Game.players_states.clear();
                Game.player_inputs.clear();
                for (const id of Game.ids_by_socket.values()) {
                    const socket = Game.sockets_by_id.get(id);
                    if (socket === undefined) {
                        continue;
                    }

                    const c = Game.player_count;
                    const team = (c.red === c.blue ? (Math.random() > 0.5 ? "red" : "blue") : (c.red > c.blue ? "blue" : "red"));
                    Game.player_count[team]++;

                    Game.set_initial_player(id, team);
                    Game.set_initial_player_input(id);
                    Game.set_initial_player_state(id);

                    send_text_frame(socket, JSON.stringify({
                        type: "set_rot",
                        r: Game.players.get(id)?.rot ?? { x: 0, y: 0, z: 0 }
                    }));
                }
                //update playersはupdate()の最後に

                //reset chunks
                Game.init_chunks();
                Game.broadcast(JSON.stringify({
                    type: "set_chunks",
                    chunks: Object.fromEntries(
                        Array.from(Game.chunks, ([key, c]) => {
                            return [key, c.map];
                        })
                    )
                }));

                //clear super break
                Game.super_break.clear();

                //clear bombs
                Game.bombs.clear();

                //start match
                Game.is_match_finished = false;
                Game.remaining_time = MATCH_TIME;
                Game.broadcast(JSON.stringify({
                    type: "start",
                    t: Game.remaining_time
                }));
            } else {
                Game.broadcast(JSON.stringify({
                    type: "update_rem_tm",
                    t: Game.wait_remaining_time
                }));
            }
        }
    }

    static update() {
        const delta_time = 1 / SERVER_FPS;
        /** @type {Array<{ key: string, pos: Vec3, block: Block }>} */
        const changed_blocks = [];
        Game.tick();
        for (const id of Game.ids_by_socket.values()) {
            const player = Game.players.get(id);
            const input = Game.player_inputs.get(id);
            const state = Game.players_states.get(id);
            if (input === undefined || player === undefined || state === undefined) {
                continue;
            }

            if (player.dead) {
                continue;
            }

            //WASD
            Game.update_player_pos_xz(player, input, state, delta_time);

            //velocity_y
            Game.update_player_pos_y(player, input, state, delta_time);

            //animation
            Game.update_player_animation(player, input);

            //mouse input
            if (!Game.is_match_finished) {
                if (input.mouse.left_click) {
                    Game.update_player_mouse_click_left(player, state, changed_blocks);
                }
                if (input.mouse.right_click) {
                    Game.update_player_mouse_click_right(player, state, changed_blocks);
                }
            }

            if (Game.is_match_finished) {
                continue;
            }

            //KeyQ
            if (input.key["KeyQ"] === 1) {
                if (state.super_break_time + SUPER_BREAK_COOLDOWN <= Game.frame) {
                    state.super_break_time = Game.frame;
                    const t = structuredClone({ pos: player.pos, rot: player.rot });
                    t.pos.y += PLAYER_EYE_Y
                    Game.super_break.add(t);
                }
            }

            //KeyE
            if (input.key["KeyE"] === 1) {
                if (state.bomb_time + BOMB_COOLDOWN <= Game.frame) {
                    const result = place_block(Game.chunks, Game.players, player, 7);
                    if (result !== null) {
                        state.bomb_time = Game.frame;
                        changed_blocks.push({ key: result.chunk_key, pos: result.pos, block: result.block });
                    }
                }
            }
        }

        //super break
        Game.update_super_break(changed_blocks);

        //bombs
        Game.update_bombs(delta_time, changed_blocks);

        //respawning
        Game.update_the_dead();

        //match finish?
        Game.check_match_state();

        //send players
        const s_players = structuredClone(Game.players);
        for (const id of s_players.keys()) {
            const p = s_players.get(id);
            if (p === undefined) {
                continue;
            }
            p.pos.x = Math.floor(p.pos.x * 100) / 100;
            p.pos.y = Math.floor(p.pos.y * 100) / 100;
            p.pos.z = Math.floor(p.pos.z * 100) / 100;
        }

        Game.broadcast(JSON.stringify({
            type: "update_players",
            players: Array.from(s_players.values())
        }));

        //send bombs
        const s_bombs = [];
        for (const b of Game.bombs) {
            s_bombs.push({ id: b.id, pos: b.pos });
        }

        Game.broadcast(JSON.stringify({
            type: "update_bombs",
            bombs: s_bombs
        }));

        if (changed_blocks.length !== 0) {
            Game.broadcast(JSON.stringify({
                type: "change_map",
                c: changed_blocks
            }));
        }
    }

    static tick() {
        Game.frame++;
        if (Game.frame % SERVER_FPS === 0) {
            if (Game.is_match_finished) {
                if (Game.wait_remaining_time > 0) {
                    Game.wait_remaining_time--;
                }
            } else {
                if (Game.remaining_time > 0) {
                    Game.remaining_time--;
                }
            }
        }
    }

    /**
     * @param {WebSocket} socket
     * @param {string} text
     */
    static handle_received_text(socket, text) {
        const id = Game.ids_by_socket.get(socket);
        if (id === undefined) {
            Game.remove_player(socket);
            socket.destroy();
            return;
        }

        let message = null;
        try {
            message = JSON.parse(text);
        } catch (error) {
            console.log("invalid message: cannot parse");
            console.log("message: ", text);
            Game.remove_player(socket);
            socket.destroy();
            return;
        }

        if (message === null || typeof message !== "object" || Array.isArray(message)) {
            console.log("invalid message: not an object");
            console.log("message: ", message);
            Game.remove_player(socket);
            socket.destroy();
            return;
        }

        if (!Object.hasOwn(message, "type")) {
            console.log("invalid message: missing type");
            console.log("message: ", message);
            Game.remove_player(socket);
            socket.destroy();
            return;
        }

        if (message.type === "input") {
            if (
                !Object.hasOwn(message, "input") ||
                !Object.hasOwn(message.input, "mouse") ||
                !Object.hasOwn(message.input.mouse, "left_click") ||
                !Object.hasOwn(message.input.mouse, "right_click")
            ) {
                console.log("invalid message");
                console.log("message: ", message);
                Game.remove_player(socket);
                socket.destroy();
                return;
            }
            Game.player_inputs.set(id, message.input);
        } else if (message.type === "rot") {
            if (
                !Object.hasOwn(message, "rot") ||
                !Object.hasOwn(message.rot, "x") ||
                !Object.hasOwn(message.rot, "y") ||
                !Object.hasOwn(message.rot, "z")
            ) {
                console.log("invalid message");
                console.log("message: ", message);
                Game.remove_player(socket);
                socket.destroy();
                return;
            }
            const player = Game.players.get(id);
            if (player !== undefined) {
                player.rot.x = (Number.isFinite(message.rot.x) ? message.rot.x : 0);
                player.rot.y = (Number.isFinite(message.rot.y) ? message.rot.y : 0);
                player.rot.z = (Number.isFinite(message.rot.z) ? message.rot.z : 0);
            }
        } else {
            console.log("invalid message: unknown message type");
            console.log("message: ", message);
            return;
        }
    }

    /**
     * @param {string} text
     */
    static broadcast(text) {
        for (const s of Game.sockets_by_id.values()) {
            if (
                !send_text_frame(s, text)
            ) {
                Game.remove_player(s);
                s.destroy();
            }
        }
    }
}
