const MAX_FLOORS = 4;
const ELEVATOR_CAPACITY = 8;
const MOVE_SPEED = 1000; // ms per floor

let elevatorState = 'IDLE'; // IDLE, UP, DOWN
let currentFloor = 1;
let passengers = []; // Array of destination floors
let waiting = {
    1: [], // Array of destination floors
    2: [],
    3: [],
    4: []
};

function spawnPerson() {
    const fromFloor = Math.floor(Math.random() * MAX_FLOORS) + 1;
    let toFloor = Math.floor(Math.random() * MAX_FLOORS) + 1;
    while (toFloor === fromFloor) {
        toFloor = Math.floor(Math.random() * MAX_FLOORS) + 1;
    }

    waiting[fromFloor].push(toFloor);
    render();

    // Wake up elevator if idle
    if (elevatorState === 'IDLE') {
        determineDirection();
        step();
    }
}

function determineDirection() {
    // If we have passengers, go in direction of first passenger or keep going if we can
    // Basic SCAN algorithm: continue in current direction until no more requests in that direction.
    // Requests include passengers inside wanting to go further, OR people waiting ahead.

    if (elevatorState === 'IDLE') {
        // Find nearest call
        let foundCall = false;
        for (let i = 1; i <= MAX_FLOORS; i++) {
            if (waiting[i].length > 0) {
                if (i > currentFloor) elevatorState = 'UP';
                else if (i < currentFloor) elevatorState = 'DOWN';
                else {
                    // Call on current floor, let step handle loading
                    // Temporary set to UP if we load someone going UP, etc. handled by step
                }
                foundCall = true;
                break;
            }
        }
        if (!foundCall) return; // Still idle
    }

    if (!callsAhead(elevatorState)) {
        // No calls ahead, switch direction if calls behind
        const opposite = elevatorState === 'UP' ? 'DOWN' : 'UP';
        if (callsAhead(opposite) || hasCallsAnywhere()) {
            elevatorState = opposite;
        } else {
            elevatorState = 'IDLE';
        }
    }
}

function hasCallsAnywhere() {
    if (passengers.length > 0) return true;
    for (let i = 1; i <= MAX_FLOORS; i++) {
        if (waiting[i].length > 0) return true;
    }
    return false;
}

function callsAhead(direction) {
    if (direction === 'UP') {
        // Are there passengers wanting to go higher?
        if (passengers.some(dest => dest > currentFloor)) return true;
        // Are there people waiting on higher floors?
        for (let i = currentFloor + 1; i <= MAX_FLOORS; i++) {
            if (waiting[i].length > 0) return true;
        }
    } else if (direction === 'DOWN') {
        if (passengers.some(dest => dest < currentFloor)) return true;
        for (let i = currentFloor - 1; i >= 1; i--) {
            if (waiting[i].length > 0) return true;
        }
    }
    return false;
}

function move() {
    if (elevatorState === 'UP') {
        currentFloor++;
    } else if (elevatorState === 'DOWN') {
        currentFloor--;
    }

    render();

    setTimeout(() => {
        step();
    }, MOVE_SPEED);
}

function loadUnload(callback) {
    let changed = false;

    // Unload
    const initialPassengers = passengers.length;
    passengers = passengers.filter(dest => dest !== currentFloor);
    if (passengers.length !== initialPassengers) {
        changed = true;
    }

    // Determine target direction for loading.
    // In SCAN, if we are UP, we prefer to pick up people going UP, but if we're changing direction,
    // we can pick up people going the other way.
    // For simplicity in a basic SCAN, we just pick up anyone if there's room,
    // but ideally we only pick up people going in our current direction.

    // Actually, simple SCAN:
    // If elevator is IDLE and people are here, set direction to their destination.
    if (elevatorState === 'IDLE' && waiting[currentFloor].length > 0) {
        const firstDest = waiting[currentFloor][0];
        elevatorState = firstDest > currentFloor ? 'UP' : 'DOWN';
    }

    const currentWaiters = [...waiting[currentFloor]];
    let remainingWaiters = [];

    for (let dest of currentWaiters) {
        if (passengers.length < ELEVATOR_CAPACITY) {
            // In pure SCAN, you only pick up if going same direction, OR if empty.
            const passengerDir = dest > currentFloor ? 'UP' : 'DOWN';
            if (elevatorState === 'IDLE' || elevatorState === passengerDir || passengers.length === 0) {
                passengers.push(dest);
                changed = true;
                elevatorState = passengerDir;
            } else {
                remainingWaiters.push(dest);
            }
        } else {
            remainingWaiters.push(dest);
        }
    }

    waiting[currentFloor] = remainingWaiters;

    if (changed) {
        const el = document.getElementById('elevator');
        el.classList.add('doors-open');
        render();
        setTimeout(() => {
            el.classList.remove('doors-open');
            callback();
        }, 1000); // 1 second to load/unload
    } else {
        callback();
    }
}

let isProcessing = false;

function step() {
    if (isProcessing) return;
    isProcessing = true;

    loadUnload(() => {
        determineDirection();

        if (elevatorState !== 'IDLE') {
            // Need to move if there are calls ahead.
            // Wait, what if someone spawned on our floor while we were loading?
            // loadUnload handles current floor. If direction is set, and calls ahead, we move.
            if (callsAhead(elevatorState)) {
                move();
            } else {
                // No calls ahead, recalculate direction in next step
                isProcessing = false;
                determineDirection(); // Update state to IDLE or opposite
                render();
                if (elevatorState !== 'IDLE') {
                     // Need to call step again to process new direction
                     setTimeout(step, 100);
                }
            }
        } else {
            // IDLE
            render();
            isProcessing = false;
        }

        isProcessing = false; // Ensure we release the lock
    });
}

function render() {
    // Render status
    document.getElementById('elevator-state').innerText = elevatorState;
    const arrow = document.getElementById('direction-arrow');
    arrow.className = 'direction-arrow';
    if (elevatorState === 'UP') {
        arrow.innerText = '↑';
        arrow.classList.add('up-arrow');
    } else if (elevatorState === 'DOWN') {
        arrow.innerText = '↓';
        arrow.classList.add('down-arrow');
    } else {
        arrow.innerText = '⭿'; // Idle symbol
        arrow.classList.add('idle');
    }

    // Render elevator position
    const elevatorEl = document.getElementById('elevator');
    // Height of one floor is 80px
    elevatorEl.style.bottom = `${(currentFloor - 1) * 80}px`;

    // Render passengers
    elevatorEl.innerHTML = '<div class="door-overlay"></div>'; // Reset
    passengers.forEach(dest => {
        const p = document.createElement('div');
        p.className = 'person';
        p.innerText = dest;
        elevatorEl.appendChild(p);
    });

    // Render waiting areas
    for (let i = 1; i <= MAX_FLOORS; i++) {
        const wArea = document.getElementById(`waiting-${i}`);
        wArea.innerHTML = '';
        waiting[i].forEach(dest => {
            const p = document.createElement('div');
            p.className = 'person arriving';
            p.innerText = dest;
            wArea.appendChild(p);
        });
    }
}

// Initial render
render();

// Start spawning people randomly
setInterval(() => {
    if (Math.random() < 0.4) { // 40% chance every 2 seconds
        spawnPerson();
    }
}, 2000);

// Ensure it starts by spawning a few
spawnPerson();
setTimeout(spawnPerson, 500);
