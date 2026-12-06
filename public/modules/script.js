import { MOUSE_SENSITIVITY } from "./config.js";
import { Chunk, parse_chunk_key } from "./chunk.js";
import {
    get_interpolated_bombs_array,
    get_interpolated_players_array
} from "./interpolate.js";
import {
    gl,
    gl_draw,
    gl_canvas,
    get_rot,
    set_rot,
    get_FOV,
    set_FOV
} from "./draw/gl/draw.js";
import {
    draw_connecting,
    ui_draw,
    ui_canvas
} from "./ui_draw.js";

const socket = new WebSocket(`${(window.location.protocol === "https:" ? "wss:" : "ws:")}//${window.location.host}`);

let id = null;
let attack_frame = -3;
let dead = false;
let respawn_rem_time = 0;

let players = new Map();
const snapshots_player = [];
const snapshots_bomb = [];
let team_point = null;
let frame = 0;
let remaining_time = null;
/** @type{Map<string, { walking: number, hit: number }>} */
let animation_frame = new Map();

let is_match_finished = false;
let winner = null;

let bombs = [];

/** @type {Map<string, Chunk>} */
let chunks = new Map();

const key_inputs = {};

const mouse_inputs = {
    movement_x: 0,
    movement_y: 0,
    left_click: false,
    right_click: false
};

window.addEventListener("beforeunload", () => { socket.close(); });

socket.addEventListener("close", (event) => {
    console.log("disconnected from server");
    console.log(`code: ${event.code}`);
    console.log(`reason: ${event.reason}`);
});

socket.addEventListener("error", (error) => { console.error(new Error(error)); });

socket.addEventListener("message", (event) => {
    let data = null;
    try {
        data = JSON.parse(event.data);
    } catch (error) {
        console.log(`error: ${error}`);
        console.log(`data: ${event.data}`);
        return;
    }

    if (data.type === null || data.type === undefined) {
        console.log("invalid message: missing type");
        console.log(`message: ${event.data}`);
        return;
    }

    switch (data.type) {
        case "init": {
            id = data.id;
            remaining_time = data.rem_tm;
            for (const p of data.players) {
                animation_frame.set(p.id, { walking: -1, hit: -1 });
                players.set(p.id, p);
            }
            team_point = data.team_point;
            for (const chunk_key of Object.keys(data.chunks)) {
                const { x: pos_x, z: pos_z } = parse_chunk_key(chunk_key);
                const c = new Chunk(pos_x, pos_z);
                c.set_map(data.chunks[chunk_key]);
                c.generate_mesh(gl);
                chunks.set(chunk_key, c);
            }
            break;
        }

        case "set_rot": {
            set_rot(data.r.x, data.r.y, data.r.z);
            break;
        }

        case "player_joined": {
            console.log(`${data.id} joined the game`);
            animation_frame.set(data.id, { walking: -1, hit: -1 });
            break;
        }

        case "player_left": {
            console.log(`${data.id} left the game`);
            players.delete(data.id);
            animation_frame.delete(data.id);
            break;
        }

        case "update_players": {
            players = new Map(data.players.map((p) => {
                return [p.id, p];
            }));

            snapshots_player.push({
                received_at: performance.now(),
                players: data.players
            });

            while (snapshots_player.length > 8) {
                snapshots_player.shift();
            }

            for (const p of data.players) {
                const animation = animation_frame.get(p.id);
                if (animation === undefined) {
                    animation_frame.set(p.id, {
                        walking: (p.animation.walking ? performance.now() : -1),
                        hit: (p.animation.hit ? performance.now() : -1)
                    });
                    continue;
                }

                if (p.animation.walking) {
                    if (animation.walking === -1) {
                        animation.walking = performance.now();
                    }
                } else {
                    animation.walking = -1;
                }

                if (p.animation.hit) {
                    if (animation.hit === -1) {
                        animation.hit = performance.now();
                    }
                } else {
                    animation.hit = -1;
                }
            }
            break;
        }

        case "update_bombs": {
            bombs = data.bombs;

            snapshots_bomb.push({
                received_at: performance.now(),
                bombs: data.bombs
            });

            while (snapshots_bomb.length > 8) {
                snapshots_bomb.shift();
            }

            break;
        }

        case "change_map": {
            const changed_chunk_key = new Set();
            for (const d of data.c) {
                chunks.get(d.key).map[d.pos.x][d.pos.y][d.pos.z] = d.block;
                changed_chunk_key.add(d.key);
            }

            for (const key of changed_chunk_key) {
                chunks.get(key).generate_mesh(gl);
            }
            break;
        }

        case "attack": {
            attack_frame = frame;
            break;
        }

        case "full": {
            document.body.innerHTML = `
                <h1>ゲームが満員です。あとでやり直してください。</h1>
                <h2>pukun1115-techの他のゲーム</h2>
                <ul>
                    <li><a href="https://paint-ball.onrender.com">paint-ball</a></li>
                    <li><a href="https://pukun1115-tech.github.io/tower-defense/">tower-defense</a></li>
                </ul>
                <h2>bloxd.ioをやろう!</h2>
                <ul>
                    <li><a href="https://bloxd.io">bloxd.io</a></li>
                </ul>
                <p><a href="https://github.com/pukun1115-tech">pukun1115-tech</a></p>
            `;
            break;
        }

        case "update_tp": {
            team_point = data.tp;
            break;
        }

        case "update_rem_tm": {
            remaining_time = data.t;
            break;
        }

        case "finish": {
            is_match_finished = true;
            winner = data.r;
            break;
        }

        case "start": {
            is_match_finished = false;
            remaining_time = data.t;
            break;
        }

        case "set_chunks": {
            for (const key of chunks.keys()) {
                chunks.get(key).delete_buffer(gl);
            }
            chunks.clear();

            for (const chunk_key of Object.keys(data.chunks)) {
                const { x: pos_x, z: pos_z } = parse_chunk_key(chunk_key);
                const c = new Chunk(pos_x, pos_z);
                c.set_map(data.chunks[chunk_key]);
                c.generate_mesh(gl);
                chunks.set(chunk_key, c);
            }
            break;
        }

        case "died": {
            dead = true;
            break;
        }

        case "up_rt": {
            respawn_rem_time = data.t;
            break;
        }

        case "respawn": {
            dead = false;
            break;
        }
    }
});

document.addEventListener("contextmenu", (event) => { event.preventDefault(); });

window.addEventListener("keydown", (event) => { key_inputs[event.code] = true; });
window.addEventListener("keyup", (event) => { key_inputs[event.code] = false; });

document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement !== gl_canvas) {
        for (const key of Object.keys(key_inputs)) {
            key_inputs[key] = false;
        }
        mouse_inputs.left_click = false;
        mouse_inputs.right_click = false;
    }
});
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        document.exitPointerLock();
    }
});
document.addEventListener("blur", () => {
    document.exitPointerLock();
});

gl_canvas.addEventListener("click", () => { gl_canvas.requestPointerLock(); });
ui_canvas.addEventListener("click", () => { gl_canvas.requestPointerLock(); });

gl_canvas.addEventListener("mousedown", (event) => {
    if (document.pointerLockElement !== gl_canvas) {
        return;
    }

    if (event.button === 0) {
        mouse_inputs.left_click = true;
    }
    if (event.button === 2) {
        mouse_inputs.right_click = true;
    }
});

gl_canvas.addEventListener("mouseup", (event) => {
    if (document.pointerLockElement !== gl_canvas) {
        return;
    }

    if (event.button === 0) {
        mouse_inputs.left_click = false;
    }
    if (event.button === 2) {
        mouse_inputs.right_click = false;
    }
});


gl_canvas.addEventListener("mousemove", (event) => {
    if (document.pointerLockElement !== gl_canvas) {
        return;
    }

    mouse_inputs.movement_x += event.movementX;
    mouse_inputs.movement_y += event.movementY;
});

function send_input() {
    if (frame % 2 === 0) {
        socket.send(JSON.stringify({
            type: "input",
            input: {
                key_inputs: {
                    "KeyW": Number(Boolean(key_inputs["KeyW"])),
                    "KeyA": Number(Boolean(key_inputs["KeyA"])),
                    "KeyS": Number(Boolean(key_inputs["KeyS"])),
                    "KeyD": Number(Boolean(key_inputs["KeyD"])),
                    "KeyC": Number(Boolean(key_inputs["KeyC"])),
                    "KeyQ": Number(Boolean(key_inputs["KeyQ"])),
                    "KeyE": Number(Boolean(key_inputs["KeyE"])),
                    "Space": Number(Boolean(key_inputs["Space"]))
                },
                mouse_inputs: {
                    left_click: mouse_inputs.left_click,
                    right_click: mouse_inputs.right_click
                }
            }
        }));
    }
}

function send_rot(rot) {
    socket.send(JSON.stringify({
        type: "rot",
        rot: {
            x: Math.floor(rot.x * 10) / 10,
            y: Math.floor(rot.y * 10) / 10,
            z: Math.floor(rot.z * 10) / 10
        }
    }));
}

function update_local_player() {
    //view

    //rot
    const rot = get_rot();
    const rot_x = Math.max(-90, Math.min(90, rot.x + mouse_inputs.movement_y * MOUSE_SENSITIVITY));
    const rot_y = rot.y - mouse_inputs.movement_x * MOUSE_SENSITIVITY;
    set_rot(rot_x, rot_y, rot.z);
    mouse_inputs.movement_x = 0;
    mouse_inputs.movement_y = 0;

    //FOV
    let FOV = get_FOV();
    if (key_inputs["KeyN"] === true) {
        FOV += 1;
    }
    if (key_inputs["KeyM"] === true) {
        FOV -= 1;
    }
    set_FOV(FOV);
}

function main_loop() {
    if (id === null) {
        draw_connecting();
    } else {
        frame++;
        //game update
        if (!dead) {
            update_local_player();
        }
        //send
        send_input();
        send_rot(get_rot());
        //draw
        const interpolated_players = get_interpolated_players_array(performance.now(), snapshots_player, players);
        const interpolated_bombs = get_interpolated_bombs_array(performance.now(), snapshots_bomb, bombs);
        const pos = interpolated_players.find((p) => p.id === id).pos;
        gl_draw(
            pos,
            chunks,
            interpolated_players,
            id,
            animation_frame,
            interpolated_bombs
        );
        ui_draw(
            players.get(id).hp,
            (attack_frame + 3 > frame),
            team_point, remaining_time,
            players.get(id).team,
            is_match_finished,
            winner,
            dead,
            respawn_rem_time
        );
        //dev
        /*
        console.log();
        */
    }

    requestAnimationFrame(() => {
        main_loop();
    });
}

main_loop();
