/**
 * @param {WebGLRenderingContext} gl
 * @param {WebGLTexture} block_texture
 * @param {Array<{ pos: Vec3, placed_time: number }>} bombs
 */
export function draw_bombs(gl, block_texture, bombs) {
    gl.bindTexture(gl.TEXTURE_2D, block_texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    for (const b of bombs) {
        //
    }
}
