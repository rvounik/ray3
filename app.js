// helpers
import helpers from './helpers/index.js';

// globals
const context = document.getElementById('canvas').getContext('2d');
const state = {
    player: {
        x: 220,
        y: 320,
        rotation: 340,
        speed: 3,
        height: 300 // 0 would mean: player is on the floor, all wall segments are drawn above the horizon (which is 300px in our case)
    },
    rayCount: 800, // for performance we could opt to go with double-width rays. for 800x600 this means 400 rays
    fov: 55,
    lengths: [],
    resolution: 100, // if the map array is 28 units wide, this translates to 2800 pixels on screen
}

const projectionWidth = 800;
const projectionHeight = 600;
const worldWidth = 2000; // World width in world units
const worldHeight = 2000; // World height in world units
const minimapWidth = 200; // Minimap width in pixels
const minimapHeight = 200; // Minimap height in pixels

// Helper to calculate the ratio
const getPlayerToMiniMapRatio = () => {
    return worldWidth / minimapWidth; // Assuming square scaling
}


let KEYCODE_LEFT = 37, KEYCODE_RIGHT = 39, KEYCODE_UP = 38, KEYCODE_DOWN = 40, KEYCODE_M = 77;

const handleKeyDown = e => {
    switch(e.keyCode) {
        case KEYCODE_LEFT:
            state.rightHeld = false;
            state.leftHeld = true;
            break;
        case KEYCODE_RIGHT:
            state.leftHeld = false;
            state.rightHeld = true;
            break;
        case KEYCODE_UP:
            state.downHeld = false;
            state.upHeld = true;
            break;
        case KEYCODE_DOWN:
            state.upHeld = false;
            state.downHeld = true;
            break;
    }
};

const handleKeyUp = e => {
    switch(e.keyCode) {
        case KEYCODE_LEFT:
            state.leftHeld = false;
            break;
        case KEYCODE_RIGHT:
            state.rightHeld = false;
            break;
        case KEYCODE_UP:
            state.upHeld = false;
            break;
        case KEYCODE_DOWN:
            state.downHeld = false;
            break;
        case KEYCODE_M:
            state.map = state.map !== true;
            break;
    }
};

// disable page movement using cursor keys
window.addEventListener("keydown", e => {
    if([37, 38, 39, 40, 77].indexOf(e.keyCode) > -1) {
        e.preventDefault();
    }
}, false);

document.onkeydown = handleKeyDown;
document.onkeyup = handleKeyUp;

const mapData = [
    [1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,1],
    [1,0,0,1,1,1,0,1],
    [1,0,0,0,0,0,0,1],
    [1,0,0,1,1,0,0,1],
    [1,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1]
];

const handleKeyPresses = () => {
    const player = state.player;

    if (state.upHeld) {

        // get new x, y according to direction the player is heading
        const newCoords = getNewCoordsForAngle(player.x, player.y, player.rotation, player.speed);

        // normalise new x, y to grid units
        const normalisedCoords = normaliseCoordsToGridCoords(newCoords[0], newCoords[1], player.rotation);

        // if the coordinates are valid and there is no wall at the requested position, move the player to that position
        if (validateGridCoords(normalisedCoords[0], normalisedCoords[1])) {
            if (!getGridCollisionForCoords(normalisedCoords[0], normalisedCoords[1])) {
                player.x = newCoords[0];
                player.y = newCoords[1];
            }
        }
    }

    if (state.downHeld) {

        // get new x, y according to direction the player is heading
        const newCoords = getNewCoordsForAngle(player.x, player.y, player.rotation, 0 - player.speed);

        // normalise new x, y to grid units with floor/ceil based on the direction the player is going
        const normalisedCoords = normaliseCoordsToGridCoords(newCoords[0], newCoords[1], player.rotation);

        // if the coordinates are valid and there is no wall at the requested position, move the player to that position
        if (validateGridCoords(normalisedCoords[0], normalisedCoords[1])) {
            if (!getGridCollisionForCoords(normalisedCoords[0], normalisedCoords[1])) {
                player.x = newCoords[0];
                player.y = newCoords[1];
            }
        }
    }

    if (state.leftHeld) {
        player.rotation -= player.speed;

        if (player.rotation < 0){ player.rotation += 360 }
    }

    if (state.rightHeld) {
        player.rotation += player.speed;

        if (player.rotation >= 360){ player.rotation -= 360 }
    }
};

const toRadians = angle => {
    return angle * (Math.PI / 180);
};

const validateGridCoords = (x, y) => {
    return (x >= 0 && y >= 0 && x < mapData[0].length && y < mapData.length)
};

const getGridCollisionForCoords = (mapX, mapY) => {
    return mapData[mapY][mapX] === 1;
};

/* to prevent fish eye effect the distance to projection should be used rather than distance to wall */
const convertRayLengthToProjectionRayLength = (rayLength, rayIndex) => {
    const degreesToPlayerCenter = state.player.rotation - (state.fov / 2) + (rayIndex * (state.fov / state.rayCount));
    const angleDiff = degreesToPlayerCenter - state.player.rotation;

    return Math.cos(toRadians(angleDiff)) * rayLength;
}

// normalise x, y to grid coordinates, with floor/ceil based on the direction the player is going
const normaliseCoordsToGridCoords = (x, y, rotation) => {
    const resolution = state.resolution;
    let nextX, nextY;

    // Ensure rotation is within 0-360 degrees
    rotation = rotation % 360;
    if (rotation < 0) rotation += 360;

    // Normalize coordinates based on the rotation
    if (rotation >= 0 && rotation < 90) {
        nextX = Math.floor(x / resolution);
        nextY = Math.max(0, Math.floor(y / resolution));
    } else if (rotation >= 90 && rotation < 180) {
        nextX = Math.floor((x - 1) / resolution);
        nextY = Math.max(0, Math.floor(y / resolution));
    } else if (rotation >= 180 && rotation < 270) {
        nextX = Math.floor((x - 1) / resolution);
        nextY = Math.max(0, Math.floor((y - 1) / resolution));
    } else {
        nextX = Math.floor(x / resolution);
        nextY = Math.max(0, Math.floor((y - 1) / resolution));
    }

    if (state.debug) {
        state.nextX = nextX;
        state.nextY = nextY;
    }

    return [nextX, nextY];
};

const getRayLength = (rayRotation, x, y) => {
    const resolution = state.resolution;

    let rotation = rayRotation % 360;
    if (rotation < 0) rotation += 360;

    const facingRight = rotation < 90 || rotation > 270; // right = 0-90 of 270-360
    const facingDown = rotation > 0 && rotation < 180; // down = 0-180

    let remainderX = facingRight
        ? resolution - (x % resolution)
        : (x % resolution);
    let remainderY = facingDown
        ? resolution - (y % resolution)
        : (y % resolution);

    if (remainderX === 0) remainderX = resolution;
    if (remainderY === 0) remainderY = resolution;

    const rad = toRadians(rotation);

    const horizontalRay = Math.abs(remainderX / Math.cos(rad));
    const verticalRay = Math.abs(remainderY / Math.sin(rad));

    return Math.min(horizontalRay, verticalRay);
};


const getNewCoordsForAngle = (x, y, rotation, length) => {
    let x2, y2;
    rotation = Math.abs(rotation % 360);

    if (rotation >= 0 && rotation < 90) {
        x2 = x + length * Math.cos(toRadians(rotation));
        y2 = y + length * Math.sin(toRadians(rotation));
    }
    if (rotation >= 90 && rotation < 180) {
        x2 = x - (length * Math.cos(toRadians(180 - rotation)));
        y2 = y + (length * Math.sin(toRadians(180 - rotation)));
    }
    if (rotation >= 180 && rotation < 270) {
        x2 = x - length * Math.cos(toRadians(180 + rotation));
        y2 = y - length * Math.sin(toRadians(180 + rotation));
    }
    if (rotation >= 270) {
        x2 = x + length * Math.cos(toRadians(360 - rotation));
        y2 = y - length * Math.sin(toRadians(360 - rotation));
    }

    return [x2, y2];
};

const calculateRays = () => {
    const { player, rayCount } = state;
    const rayIteration = state.fov / state.rayCount; // sets how many "degrees" each ray is covering

    let firstRayRot = player.rotation - (state.fov / 2);

    firstRayRot = firstRayRot < 0 ? firstRayRot + 360 : firstRayRot; // in case player rotation - half the fov returns a negative

    // this holds the calculated lengths, so the drawProjection method can utilise it to draw the segments
    state.lengths = [];

    // draw each ray, calculate how long it is before hitting the wall
    for (let c = 0; c < rayCount; c++) {

        let totalRayLength = 0;

        // reset old coordinates for this ray
        let oldCoords = [];

        // determine rotation offset based in which ray iteration is being calculated
        let rayRotation = firstRayRot + (c * rayIteration);

        // get the length of the ray from player coordinates to edge of grid unit the player is in
        let rayLength = getRayLength(rayRotation, player.x, player.y);

        // Skip to the next iteration if rayLength is not valid
        if (!rayLength) {
            continue;
        }

        // get the coordinates where the previously calculated ray intersects the grid (these are the new coordinates)
        let newCoords = getNewCoordsForAngle(player.x, player.y, rayRotation, rayLength);

        // convert the new coordinates to coordinates that can be queried as map data to see if it has a wall
        let gridCoords = normaliseCoordsToGridCoords(newCoords[0], newCoords[1], rayRotation);

        if (!getGridCollisionForCoords(gridCoords[0], gridCoords[1])) {
            totalRayLength = rayLength; // add the length of the first line to reach the grid edge
        } else {
            totalRayLength = getRayLength(rayRotation, player.x, player.y);
        }

        // keep calculating the new coordinates for the ray until it hits a wall or the map data is exhausted
        while(validateGridCoords(gridCoords[0], gridCoords[1]) && !getGridCollisionForCoords(gridCoords[0], gridCoords[1])) {

            // store old coords since they serve as a starting point for the new triangle
            oldCoords = newCoords;

            // calculate the ray length to the next intersection, starting from new coordinates
            rayLength = getRayLength(rayRotation, newCoords[0], newCoords[1]);

            // calculate the new coordinates, starting not at player position, but at the previously stored coords (called oldCoords by now)
            newCoords = getNewCoordsForAngle(oldCoords[0], oldCoords[1], rayRotation, rayLength);

            // convert newCoords to grid coordinates that can be queried for wall detection / end of array
            gridCoords = normaliseCoordsToGridCoords(newCoords[0], newCoords[1], rayRotation);

            // increment total ray length if still within map boundaries
            if (validateGridCoords(gridCoords[0], gridCoords[1])) {
                totalRayLength += rayLength;
            }
        }

        state.lengths.push({
            length: totalRayLength,
            rayRotation
        });
    }
};

const drawProjection = () => {

    for (let a = 0; a < state.rayCount; a++) {
        context.save();

        context.translate(a * (800 / state.rayCount), 0);

        // define clipping mask (for 2x2 pixel mode, it should do 'lineTo(2, ...' etc)
        context.beginPath();
        context.translate(0, 0);
        context.lineTo((800 / state.rayCount), 0);
        context.lineTo((800 / state.rayCount), 600);
        context.lineTo(0, 600);
        context.lineTo(0, 0);
        context.clip();

        if (state.lengths.length) {
            const distanceToWall = state.lengths[a].length;
            const distanceToProjection = convertRayLengthToProjectionRayLength(distanceToWall, a);
            const drawDistance = 600;

            context.globalAlpha = distanceToProjection > 600 ? 0 : 1 - (distanceToProjection / 600);
            context.fillStyle = '#9999bb';

            const wallHeight = 300 * (100 / distanceToProjection);

            if (distanceToProjection < drawDistance) {
                context.fillRect(
                    0,
                    (600 - wallHeight) / 2, // just align vertically. todo: ensure player.height is respected here instead
                    800 / state.rayCount,
                    wallHeight
                );
            }
        }

        context.restore();
    }
};

const renderMinimap = () => {
    const { x, y, rotation } = state.player;

    const playerToMiniMapRatio = getPlayerToMiniMapRatio();

    const scaledX = x / playerToMiniMapRatio;
    const scaledY = y / playerToMiniMapRatio;

    const miniMapUnitSize = minimapWidth / mapData[0].length; // Calculate unit size dynamically

    context.save();

    for (let a = 0; a < mapData.length; a++) {
        for (let b = 0; b < mapData[a].length; b++) {
            context.fillStyle = mapData[a][b] === 1 ? '#aaaaaa' : '#ffffff'; // wall (1) or nothing (0)
            context.globalAlpha = 0.5;
            context.fillRect(b * miniMapUnitSize, a * miniMapUnitSize, miniMapUnitSize, miniMapUnitSize);
            context.strokeRect(b * miniMapUnitSize, a * miniMapUnitSize, miniMapUnitSize, miniMapUnitSize);
            context.globalAlpha = 1;
        }
    }

    context.fillStyle = '#ff0000';
    context.fillRect(scaledX - 2, scaledY - 2, 4, 4);

    // determine endpoints for the 'rotation indicator'
    const endOfRotationIndicator = getNewCoordsForAngle(x, y, rotation, 500);

    // scale endpoints to minimap
    const scaledEndX = endOfRotationIndicator[0] / playerToMiniMapRatio;
    const scaledEndY = endOfRotationIndicator[1] / playerToMiniMapRatio;

    // draw the line of sight (rotation indicator)
    context.strokeStyle = '#ff0000';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(scaledX, scaledY);
    context.lineTo(scaledEndX, scaledEndY);
    context.stroke();

    context.restore();
}

const update = () => {
    helpers.Canvas.clearCanvas(context, '#ffffff');
    calculateRays();
    drawProjection();
    renderMinimap();
    handleKeyPresses();

    requestAnimationFrame(() => {
        update();
    });
};

update();

console.log('Loading raycaster 3.0');
console.log('Projection dimensions:', projectionWidth, 'x', projectionHeight);
console.log('World dimensions:', worldWidth, 'x', worldHeight);
console.log('Minimap dimensions:', minimapWidth, 'x', minimapHeight);
console.log('Minimap unit size (in pixels):', minimapWidth / mapData[0].length);
console.log('World unit size (in pixels):', worldWidth / mapData[0].length);
