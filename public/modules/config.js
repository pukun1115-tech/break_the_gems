//@ts-checks

export const SERVER_FPS = 20;

export const CHUNK_SIZE_X = 16;
export const CHUNK_SIZE_Y = 32;
export const CHUNK_SIZE_Z = 16;

export const PLAYER_EYE_Y = 1.4;
export const PLAYER_EYE_Y_CROUCH = 1.2;
export const PLAYER_CROUCH_ANGLE = 30;

export const MOUSE_SENSITIVITY = 0.05;

export const BLOCK_TEXTURE_SIZE = 32;
export const PLAYER_TEXTURE_SIZE = 64;

/**
 * @param {Array<number>} coords
 * @returns {Array<number>}
 */
export function scale_UV(coords) {
    return coords.map((x) => {
        return x / BLOCK_TEXTURE_SIZE;
    });
}

function create_block_UV({ top, bottom = top, front = top, back = front, right = back, left = right }) {
    return {
        "top": scale_UV(top),
        "bottom": scale_UV(bottom),
        "front": scale_UV(front),
        "back": scale_UV(back),
        "right": scale_UV(right),
        "left": scale_UV(left)
    };
}

/**
 * @param {string} type
 */
function create_cube_texture_coord_array(type) {
    const result = [];
    result.push(...BLOCK_TEXTURECOORD[type]["front"]);
    result.push(...BLOCK_TEXTURECOORD[type]["back"]);
    result.push(...BLOCK_TEXTURECOORD[type]["right"]);
    result.push(...BLOCK_TEXTURECOORD[type]["left"]);
    result.push(...BLOCK_TEXTURECOORD[type]["top"]);
    result.push(...BLOCK_TEXTURECOORD[type]["bottom"]);
    return structuredClone(result);
}

export const BLOCK_TYPES = {
    0: "air",
    1: "bedrock",
    2: "red_dirt",
    3: "red_gem",
    4: "blue_dirt",
    5: "blue_gem",
    6: "gray_dirt",
    7: "bomb"
};

/**
 * @type {Record<string, { top: Array<number>, bottom: Array<number>, front: Array<number>, back: Array<number>, right: Array<number>, left: Array<number> }>}
 */
export const BLOCK_TEXTURECOORD = {
    "1": create_block_UV({
        "top": [
            1, 7,
            7, 7,
            7, 1,
            1, 1
        ]
    }),
    "2": create_block_UV({
        "top": [
            9, 7,
            15, 7,
            15, 1,
            9, 1
        ]
    }),
    "3": create_block_UV({
        "top": [
            17, 7,
            23, 7,
            23, 1,
            17, 1
        ]
    }),
    "4": create_block_UV({
        "top": [
            25, 7,
            31, 7,
            31, 1,
            25, 1
        ]
    }),
    "5": create_block_UV({
        "top": [
            1, 15,
            7, 15,
            7, 9,
            1, 9
        ]
    }),
    "6": create_block_UV({
        "top": [
            9, 15,
            15, 15,
            15, 9,
            9, 9
        ]
    }),
    "7": create_block_UV({
        "top": [
            25, 15,
            31, 15,
            31, 9,
            25, 9
        ],
        "front": [
            17, 15,
            23, 15,
            23, 9,
            17, 9
        ]
    })
};

export const bomb_texture_coord = create_cube_texture_coord_array("7");