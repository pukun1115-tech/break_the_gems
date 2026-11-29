export class Bomb {
    constructor(x, y, z, time) {
        this.pos = {
            x: x,
            y: y,
            z: z
        };
        this.velocity = {
            x: 0,
            y: 1,
            z: 0
        };
        this.t = time;
    }

    update() {
        //
    }
}
