import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getPart, resolveColor } from './catalog.js';
import { brickBounds } from './collision.js';
export class LivingRoomWebgl {
    canvas;
    renderer;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
    root = new THREE.Group();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    target = new THREE.Vector3(0, 3, 0);
    orbit = { radius: 52, theta: Math.PI * 0.28, phi: Math.PI * 0.34 };
    elementGroups = new Map();
    patternTextures = new Map();
    showStuds = true;
    selectedId = null;
    currentScene = null;
    dragging = false;
    draggingElementId = null;
    dragMoved = false;
    suppressClick = false;
    dragOffset = [0, 0];
    lastPointer = { x: 0, y: 0 };
    constructor(canvas) {
        this.canvas = canvas;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;
        this.scene.background = new THREE.Color('#e8f3f8');
        this.scene.add(this.root);
        this.addLights();
        this.bindInput();
        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.animate();
    }
    addLights() {
        this.scene.add(new THREE.HemisphereLight('#fffaf2', '#7a6758', 2.0));
        const key = new THREE.DirectionalLight('#fff5dc', 4.5);
        key.position.set(18, 32, 16);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.left = -30;
        key.shadow.camera.right = 30;
        key.shadow.camera.top = 30;
        key.shadow.camera.bottom = -30;
        key.shadow.bias = -0.0005;
        this.scene.add(key);
        const fill = new THREE.DirectionalLight('#b8d8ff', 1.3);
        fill.position.set(-18, 12, -16);
        this.scene.add(fill);
    }
    bindInput() {
        this.canvas.addEventListener('pointerdown', (event) => {
            const id = this.pickElementId(event);
            this.lastPointer = { x: event.clientX, y: event.clientY };
            this.dragMoved = false;
            this.suppressClick = false;
            if (id && this.currentScene) {
                this.selectedId = id;
                this.refreshSelection();
                window.dispatchEvent(new CustomEvent('bricklivingroom-select', { detail: { elementId: id } }));
                const point = this.floorPoint(event);
                const element = this.currentScene.elements.find((candidate) => candidate.id === id);
                if (point && element) {
                    this.draggingElementId = id;
                    this.dragOffset = [element.position[0] - point.x, element.position[1] - point.z];
                    this.canvas.setPointerCapture(event.pointerId);
                    return;
                }
            }
            this.dragging = true;
            this.canvas.setPointerCapture(event.pointerId);
        });
        this.canvas.addEventListener('pointermove', (event) => {
            if (this.draggingElementId && this.currentScene) {
                const point = this.floorPoint(event);
                const element = this.currentScene.elements.find((candidate) => candidate.id === this.draggingElementId);
                const group = this.elementGroups.get(this.draggingElementId);
                if (point && element && group) {
                    const x = point.x + this.dragOffset[0];
                    const z = point.z + this.dragOffset[1];
                    group.position.set(x - element.position[0], 0, z - element.position[1]);
                    this.dragMoved = true;
                    this.suppressClick = true;
                }
                return;
            }
            if (!this.dragging)
                return;
            const dx = event.clientX - this.lastPointer.x;
            const dy = event.clientY - this.lastPointer.y;
            this.lastPointer = { x: event.clientX, y: event.clientY };
            this.orbit.theta -= dx * 0.008;
            this.orbit.phi = Math.max(0.16, Math.min(Math.PI * 0.47, this.orbit.phi + dy * 0.008));
            this.updateCamera();
        });
        this.canvas.addEventListener('pointerup', (event) => {
            if (this.draggingElementId && this.currentScene) {
                const id = this.draggingElementId;
                const element = this.currentScene.elements.find((candidate) => candidate.id === id);
                const group = this.elementGroups.get(id);
                if (element && group && this.dragMoved) {
                    const x = element.position[0] + group.position.x;
                    const z = element.position[1] + group.position.z;
                    group.position.set(0, 0, 0);
                    window.dispatchEvent(new CustomEvent('bricklivingroom-drag', { detail: { elementId: id, x, z } }));
                }
                this.draggingElementId = null;
            }
            this.dragging = false;
            if (this.canvas.hasPointerCapture(event.pointerId))
                this.canvas.releasePointerCapture(event.pointerId);
        });
        this.canvas.addEventListener('wheel', (event) => {
            event.preventDefault();
            this.orbit.radius = Math.max(15, Math.min(90, this.orbit.radius * (1 + event.deltaY * 0.001)));
            this.updateCamera();
        }, { passive: false });
        this.canvas.addEventListener('click', (event) => this.selectAt(event));
    }
    pickElementId(event) {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        return this.raycaster.intersectObjects(this.root.children, true).find((item) => item.object.userData.elementId)?.object.userData.elementId;
    }
    floorPoint(event) {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const point = new THREE.Vector3();
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        return this.raycaster.ray.intersectPlane(plane, point);
    }
    selectAt(event) {
        if (this.suppressClick) {
            this.suppressClick = false;
            return;
        }
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hit = this.raycaster.intersectObjects(this.root.children, true).find((item) => item.object.userData.elementId);
        const id = hit?.object.userData.elementId;
        if (id) {
            this.selectedId = id;
            this.refreshSelection();
            window.dispatchEvent(new CustomEvent('bricklivingroom-select', { detail: { elementId: id } }));
        }
    }
    refreshSelection() {
        for (const [id, group] of this.elementGroups) {
            const selected = id === this.selectedId;
            group.traverse((object) => {
                const mesh = object;
                if (!mesh.material || !(mesh.material instanceof THREE.MeshStandardMaterial))
                    return;
                mesh.material.emissive.set(selected ? '#8a5b28' : '#000000');
                mesh.material.emissiveIntensity = selected ? 0.38 : 0;
            });
        }
    }
    resize() {
        const width = Math.max(1, this.canvas.clientWidth);
        const height = Math.max(1, this.canvas.clientHeight);
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.updateCamera();
    }
    updateCamera() {
        const spherical = new THREE.Spherical(this.orbit.radius, this.orbit.phi, this.orbit.theta);
        this.camera.position.copy(this.target).add(new THREE.Vector3().setFromSpherical(spherical));
        this.camera.lookAt(this.target);
    }
    clear() {
        for (const child of [...this.root.children]) {
            this.root.remove(child);
            child.traverse((object) => {
                const mesh = object;
                mesh.geometry?.dispose();
                if (Array.isArray(mesh.material))
                    mesh.material.forEach((material) => material.dispose());
                else
                    mesh.material?.dispose();
            });
        }
        this.elementGroups.clear();
    }
    patternTexture(base, accent, motif, kind) {
        const key = [base, accent, motif, kind].join('|');
        const cached = this.patternTextures.get(key);
        if (cached)
            return cached;
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        const context = canvas.getContext('2d');
        context.fillStyle = base;
        context.fillRect(0, 0, 96, 96);
        context.globalAlpha = 0.82;
        if (kind === 'rug') {
            context.strokeStyle = accent;
            context.lineWidth = 5;
            context.strokeRect(4, 4, 88, 88);
            context.lineWidth = 2;
            context.strokeRect(12, 12, 72, 72);
            context.fillStyle = motif;
            for (const [x, y] of [[24, 24], [72, 24], [24, 72], [72, 72], [48, 48]]) {
                context.beginPath();
                context.arc(x, y, x === 48 && y === 48 ? 13 : 8, 0, Math.PI * 2);
                context.fill();
                context.strokeStyle = accent;
                context.beginPath();
                context.arc(x, y, x === 48 && y === 48 ? 18 : 12, 0, Math.PI * 2);
                context.stroke();
            }
            context.strokeStyle = motif;
            context.lineWidth = 2;
            for (let i = 0; i < 6; i++) {
                context.beginPath();
                context.moveTo(16 + i * 14, 40);
                context.quadraticCurveTo(23 + i * 14, 30, 30 + i * 14, 40);
                context.stroke();
            }
            context.globalAlpha = 0.65;
            context.fillStyle = accent;
            for (const [x, y] of [[16, 16], [48, 16], [80, 16], [16, 80], [48, 80], [80, 80], [16, 48], [80, 48]]) {
                for (let petal = 0; petal < 4; petal++) {
                    const angle = petal * Math.PI / 2;
                    context.save();
                    context.translate(x + Math.cos(angle) * 5, y + Math.sin(angle) * 5);
                    context.rotate(angle);
                    context.beginPath();
                    context.ellipse(0, 0, 2.5, 5, 0, 0, Math.PI * 2);
                    context.fill();
                    context.restore();
                }
            }
        }
        else if (kind === 'wallpaper') {
            context.globalAlpha = 0.25;
            context.strokeStyle = accent;
            context.lineWidth = 2;
            for (let x = 6; x < 96; x += 16) {
                context.beginPath();
                context.moveTo(x, 0);
                context.lineTo(x, 96);
                context.stroke();
            }
            context.globalAlpha = 0.16;
            context.fillStyle = motif;
            for (let x = 8; x < 96; x += 16)
                for (let y = 8; y < 96; y += 20) {
                    context.beginPath();
                    context.arc(x, y, 2, 0, Math.PI * 2);
                    context.fill();
                }
        }
        else if (kind === 'wood') {
            context.globalAlpha = 0.38;
            context.strokeStyle = accent;
            context.lineWidth = 3;
            for (let x = -12; x < 110; x += 18) {
                context.beginPath();
                context.moveTo(x, 0);
                context.bezierCurveTo(x + 8, 24, x - 8, 48, x + 3, 96);
                context.stroke();
            }
            context.globalAlpha = 0.24;
            context.strokeStyle = motif;
            context.lineWidth = 1;
            for (let y = 12; y < 96; y += 18) {
                context.beginPath();
                context.moveTo(0, y);
                context.quadraticCurveTo(48, y - 5, 96, y + 2);
                context.stroke();
            }
        }
        else {
            context.strokeStyle = accent;
            context.lineWidth = 3;
            for (let y = 12; y < 96; y += 24) {
                context.beginPath();
                context.moveTo(0, y);
                context.quadraticCurveTo(24, y - 10, 48, y);
                context.quadraticCurveTo(72, y + 10, 96, y);
                context.stroke();
            }
            context.fillStyle = motif;
            for (const [x, y] of [[18, 18], [68, 34], [34, 70], [80, 82]]) {
                context.beginPath();
                context.arc(x, y, 4, 0, Math.PI * 2);
                context.fill();
            }
            context.globalAlpha = 0.48;
            context.strokeStyle = accent;
            context.lineWidth = 1.5;
            for (const [x, y] of [[18, 18], [68, 34], [34, 70], [80, 82]]) {
                for (let petal = 0; petal < 5; petal++) {
                    const angle = petal * Math.PI * 2 / 5;
                    context.save();
                    context.translate(x + Math.cos(angle) * 5, y + Math.sin(angle) * 5);
                    context.rotate(angle);
                    context.beginPath();
                    context.ellipse(0, 0, 2, 4, 0, 0, Math.PI * 2);
                    context.stroke();
                    context.restore();
                }
            }
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(1.4, 1.4);
        this.patternTextures.set(key, texture);
        return texture;
    }
    material(color, roughness = 0.36, pattern, options) {
        const material = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(resolveColor(color)), roughness, metalness: options?.metalness ?? 0.02,
            clearcoat: 0.28, clearcoatRoughness: 0.24,
        });
        if (options?.transmission !== undefined) {
            material.transmission = options.transmission;
            material.opacity = options.opacity ?? 0.72;
            material.transparent = material.opacity < 1;
            material.depthWrite = false;
        }
        if (pattern?.accent || pattern?.motif)
            material.map = this.patternTexture(resolveColor(color), resolveColor(pattern.accent, resolveColor(color)), resolveColor(pattern.motif, resolveColor(color)), pattern.kind || 'textile');
        return material;
    }
    wallMaterial(color) {
        const material = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(resolveColor(color)), roughness: 0.58, metalness: 0,
            clearcoat: 0.08, clearcoatRoughness: 0.45,
            depthWrite: true,
        });
        material.map = this.patternTexture(color, '#d5c8b7', '#f4eee3', 'wallpaper');
        material.map.repeat.set(1.1, 2.2);
        return material;
    }
    wedgeGeometry(width, height, depth) {
        const x = width / 2;
        const y = height / 2;
        const z = depth / 2;
        const vertices = new Float32Array([
            -x, -y, -z, x, -y, -z, -x, y, -z,
            -x, -y, z, x, -y, z, -x, y, z,
        ]);
        const indices = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0];
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        return geometry;
    }
    archGeometry(width, height, depth) {
        const shape = new THREE.Shape();
        const x = width / 2;
        const y = height / 2;
        shape.moveTo(-x, -y);
        shape.lineTo(x, -y);
        shape.lineTo(x, y * 0.15);
        shape.absarc(0, y * 0.15, x, 0, Math.PI, false);
        shape.lineTo(-x, -y);
        const hole = new THREE.Path();
        const holeX = Math.max(0.12, x * 0.48);
        hole.moveTo(-holeX, -y);
        hole.lineTo(holeX, -y);
        hole.lineTo(holeX, y * 0.05);
        hole.absarc(0, y * 0.05, holeX, 0, Math.PI, false);
        hole.lineTo(-holeX, -y);
        shape.holes.push(hole);
        const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
        geometry.translate(0, 0, -depth / 2);
        return geometry;
    }
    partGeometry(part) {
        const [width, height, depth] = part.size;
        if (part.shape === 'cylinder')
            return new THREE.CylinderGeometry(Math.min(width, depth) * 0.48, Math.min(width, depth) * 0.48, height, 24);
        if (part.shape === 'oval') {
            const geometry = new THREE.CylinderGeometry(0.5, 0.5, height, 32);
            geometry.scale(width, 1, depth);
            return geometry;
        }
        if (part.shape === 'wedge')
            return this.wedgeGeometry(width, height, depth);
        if (part.shape === 'leaf') {
            const geometry = new THREE.SphereGeometry(0.5, 16, 10);
            geometry.scale(width, height, depth);
            return geometry;
        }
        if (part.shape === 'shade')
            return new THREE.CylinderGeometry(Math.min(width, depth) * 0.5, Math.min(width, depth) * 0.22, height, 24, 1, false);
        if (part.shape === 'arch')
            return this.archGeometry(width, height, depth);
        if (part.shape === 'cone')
            return new THREE.ConeGeometry(Math.min(width, depth) * 0.48, height, 20);
        if (part.shape === 'capsule') {
            const radius = Math.max(0.08, Math.min(width, depth) * 0.43);
            const length = Math.max(0.08, height - radius * 2);
            const geometry = new THREE.CapsuleGeometry(radius, length, 8, 18);
            geometry.scale(width / (radius * 2), 1, depth / (radius * 2));
            return geometry;
        }
        if (part.shape === 'pillow') {
            const radius = Math.max(0.12, Math.min(width, height, depth) * 0.28);
            return new RoundedBoxGeometry(width, height, depth, 5, radius);
        }
        if (part.shape === 'spindle') {
            const radius = Math.max(0.08, Math.min(width, depth) * 0.45);
            const points = [
                new THREE.Vector2(radius * 0.55, -height / 2),
                new THREE.Vector2(radius * 0.9, -height * 0.36),
                new THREE.Vector2(radius * 0.52, -height * 0.16),
                new THREE.Vector2(radius, 0),
                new THREE.Vector2(radius * 0.52, height * 0.16),
                new THREE.Vector2(radius * 0.9, height * 0.36),
                new THREE.Vector2(radius * 0.55, height / 2),
            ];
            const geometry = new THREE.LatheGeometry(points, 20);
            geometry.scale(width / (radius * 2), 1, depth / (radius * 2));
            return geometry;
        }
        if (part.shape === 'scroll') {
            const radius = Math.max(0.12, Math.min(width, height) * 0.28);
            const tube = Math.max(0.06, Math.min(width, height, depth) * 0.12);
            const geometry = new THREE.TorusGeometry(radius, tube, 12, 24, Math.PI * 1.65);
            geometry.scale(Math.max(0.7, width / 1.2), Math.max(0.55, Math.min(1.45, height / 2.2)), Math.max(0.4, depth / 0.5));
            return geometry;
        }
        const radius = Math.min(0.09, Math.min(...part.size) * 0.12);
        return new RoundedBoxGeometry(width, height, depth, 2, radius);
    }
    addStuds(part, brick, group) {
        if (!this.showStuds || !part.studded)
            return;
        const rotated = brick.rotation % 180 !== 0;
        const width = rotated ? part.size[2] : part.size[0];
        const depth = rotated ? part.size[0] : part.size[2];
        const studMaterial = this.material(brick.color, 0.28);
        for (let x = 0; x < Math.floor(width); x += 1)
            for (let z = 0; z < Math.floor(depth); z += 1) {
                const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.12, 16), studMaterial);
                const localX = -width / 2 + x + 0.5;
                const localZ = -depth / 2 + z + 0.5;
                const angle = THREE.MathUtils.degToRad(brick.rotation);
                const rotatedX = localX * Math.cos(angle) - localZ * Math.sin(angle);
                const rotatedZ = localX * Math.sin(angle) + localZ * Math.cos(angle);
                const partHeight = part.size[1];
                stud.position.set(brick.position[0] + rotatedX, brick.position[1] + partHeight / 2 + 0.06, brick.position[2] + rotatedZ);
                stud.castShadow = true;
                stud.receiveShadow = true;
                stud.userData.elementId = brick.elementId;
                group.add(stud);
            }
    }
    addRoom(scene) {
        const room = scene.room;
        const floorMaterial = this.material(room.floorColor);
        const floor = new THREE.Mesh(new THREE.BoxGeometry(room.width, 0.25, room.depth), floorMaterial);
        floor.position.set(0, -0.125, 0);
        floor.receiveShadow = true;
        this.root.add(floor);
        const plankMaterial = this.material(room.floorColor, 0.62);
        plankMaterial.color.multiplyScalar(0.72);
        for (let row = 0, z = -room.depth / 2 + 1; z < room.depth / 2; row++, z += 2) {
            const seam = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1, room.width - 0.4), 0.035, 0.045), plankMaterial.clone());
            seam.position.set(0, 0.016, z);
            seam.receiveShadow = true;
            this.root.add(seam);
            const offset = row % 2 ? 3 : 0;
            for (let x = -room.width / 2 + offset; x < room.width / 2; x += 6) {
                const joint = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 1.95), plankMaterial.clone());
                joint.position.set(x, 0.018, z - 1);
                joint.receiveShadow = true;
                this.root.add(joint);
            }
        }
        const wallMaterial = this.wallMaterial(room.wallColor);
        const wallThickness = 0.25;
        const wallHeight = room.height;
        const trimMaterial = this.material('#c69a70', 0.52);
        const seamMaterial = this.material(room.wallColor, 0.8);
        seamMaterial.color.multiplyScalar(0.68);
        const addWall = (position, size, opacity, openSide = false) => {
            const material = wallMaterial.clone();
            if (openSide) {
                material.transparent = true;
                material.opacity = opacity;
                material.depthWrite = false;
            }
            else {
                material.color.multiplyScalar(opacity);
            }
            const wall = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
            wall.position.set(...position);
            wall.receiveShadow = true;
            this.root.add(wall);
        };
        const addBaseboard = (position, size) => {
            const board = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, 0.035), trimMaterial.clone());
            board.position.set(...position);
            board.castShadow = true;
            board.receiveShadow = true;
            this.root.add(board);
        };
        const addWallSeams = (side) => {
            for (let y = 1; y < wallHeight; y += 1) {
                const horizontal = side === 'back' || side === 'front';
                const line = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? room.width - 0.2 : 0.025, 0.025, horizontal ? 0.025 : room.depth - 0.2), seamMaterial.clone());
                line.position.set(horizontal ? 0 : side === 'left' ? -room.width / 2 + 0.14 : room.width / 2 - 0.14, y, horizontal ? (side === 'back' ? -room.depth / 2 + 0.14 : room.depth / 2 - 0.14) : 0);
                line.material.transparent = true;
                line.material.opacity = 0.26;
                line.renderOrder = 1;
                this.root.add(line);
                const alongExtent = horizontal ? room.width : room.depth;
                const offset = y % 2 ? 0 : 2;
                for (let along = -alongExtent / 2 + offset; along < alongExtent / 2; along += 4) {
                    const joint = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.95, 0.025), seamMaterial.clone());
                    joint.position.set(horizontal ? along : side === 'left' ? -room.width / 2 + 0.145 : room.width / 2 - 0.145, y - 0.5, horizontal ? (side === 'back' ? -room.depth / 2 + 0.145 : room.depth / 2 - 0.145) : along);
                    joint.material.transparent = true;
                    joint.material.opacity = 0.22;
                    joint.renderOrder = 1;
                    this.root.add(joint);
                }
            }
        };
        if (room.walls.includes('back')) {
            addWall([0, wallHeight / 2, -room.depth / 2], [room.width, wallHeight, wallThickness], 0.9);
            addBaseboard([0, 0.28, -room.depth / 2 + 0.14], [room.width - 0.2, 0.45, 0.18]);
            addWallSeams('back');
        }
        if (room.walls.includes('front')) {
            addWall([0, wallHeight / 2, room.depth / 2], [room.width, wallHeight, wallThickness], 0.35);
            addWallSeams('front');
        }
        if (room.walls.includes('left')) {
            addWall([-room.width / 2, wallHeight / 2, 0], [wallThickness, wallHeight, room.depth], 0.12, true);
            addBaseboard([-room.width / 2 + 0.14, 0.28, 0], [0.18, 0.45, room.depth - 0.2]);
            addWallSeams('left');
        }
        if (room.walls.includes('right')) {
            addWall([room.width / 2, wallHeight / 2, 0], [wallThickness, wallHeight, room.depth], 0.12, true);
            addBaseboard([room.width / 2 - 0.14, 0.28, 0], [0.18, 0.45, room.depth - 0.2]);
            addWallSeams('right');
        }
        // Keep the ceiling open for editing and photo review. The old opaque
        // rails dominated the isometric render and looked like floating bars.
        const ceilingTrim = this.material('#f3eee5', 0.72);
        ceilingTrim.transparent = true;
        ceilingTrim.opacity = 0.22;
        ceilingTrim.depthWrite = false;
        for (let z = -room.depth / 2 + 2; z < room.depth / 2; z += 4) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(room.width - 0.35, 0.08, 0.18), ceilingTrim.clone());
            rail.position.set(0, room.height - 0.18, z);
            rail.castShadow = false;
            this.root.add(rail);
        }
    }
    addContactShadow(scene, element, group) {
        // A small baked contact patch makes floor furniture feel planted even when
        // the scene is viewed with soft lighting or at a low camera angle.
        if (element.kind === 'rug' || element.kind === 'curtain' || element.kind === 'window' || element.kind === 'door')
            return;
        const bricks = scene.bricks.filter((brick) => brick.elementId === element.id);
        if (!bricks.length || Math.min(...bricks.map((brick) => brickBounds(brick).minY)) > 0.12)
            return;
        const boxes = bricks.map(brickBounds);
        const minX = Math.min(...boxes.map((box) => box.minX));
        const maxX = Math.max(...boxes.map((box) => box.maxX));
        const minZ = Math.min(...boxes.map((box) => box.minZ));
        const maxZ = Math.max(...boxes.map((box) => box.maxZ));
        const width = Math.max(1.1, maxX - minX - 0.18);
        const depth = Math.max(1.1, maxZ - minZ - 0.18);
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({
            color: '#24150e',
            transparent: true,
            opacity: element.role === 'furniture' ? 0.14 : 0.09,
            depthWrite: false,
            blending: THREE.MultiplyBlending,
        }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.set((minX + maxX) / 2, 0.012, (minZ + maxZ) / 2);
        shadow.scale.set(width / 2, depth / 2, 1);
        shadow.renderOrder = 2;
        shadow.userData.elementId = element.id;
        group.add(shadow);
    }
    addBrick(scene, brick, group) {
        const part = getPart(brick.partId);
        const owner = scene.elements.find((element) => element.id === brick.elementId);
        const style = owner?.style || {};
        const mirror = part.id.includes('mirror');
        const glass = part.id.includes('glass') || mirror;
        const textured = owner && ((['sofa', 'sectional-sofa', 'chaise-lounge', 'armchair', 'recliner', 'round-pouf', 'fireplace-bench', 'window-seat', 'piano-stool', 'cushion', 'throw'].includes(owner.kind) && ['sofa_cushion_2x2', 'sofa_back_2x2', 'sofa_back_roll_8x1', 'armchair_back_roll_4x1', 'sofa_pillow_2x2', 'sofa_front_apron_8x1', 'armchair_front_apron_4x1', 'chaise_cushion_4x3', 'chaise_back_4x1', 'chaise_arm_1x4', 'chaise_bolster_3x1', 'recliner_back_3x2', 'recliner_footrest_2x3', 'pouf_cushion_3x3', 'bench_cushion_8x2', 'window_seat_cushion_8x3', 'window_seat_pillow_2x2', 'piano_stool_seat_3x2', 'rolled_arm_1x4', 'upholstery_roll_1x4', 'upholstery_piping_1x4', 'throw_blanket_4x3'].includes(brick.partId))
            || (owner.kind === 'rug' && brick.partId.startsWith('tile_'))
            || (owner.kind === 'tablecloth' && brick.partId.includes('tablecloth'))
            || (owner.kind === 'curtain' && ['curtain_panel_2x6', 'curtain_valance_4x1'].includes(brick.partId)));
        const wood = owner && !glass && (['coffee-table', 'display-cabinet', 'fireplace', 'sideboard', 'bookcase', 'cabinet', 'piano', 'console-table', 'nesting-tables', 'bar-cart', 'built-in-media-wall', 'fireplace-bench', 'window-seat', 'piano-stool'].includes(owner.kind)
            || ['sofa_arm_1x4', 'armrest_1x3', 'chaise_arm_1x4', 'carved_leg_1x1', 'carved_crest_4x1', 'carved_rail_8x1', 'furniture_arch_1x4', 'cabinet_post_1x1', 'cabinet_crown_scroll_8x1', 'fireplace_pilaster_1x8', 'fireplace_mantel_10x2', 'furniture_apron_6x1', 'table_pedestal_2x2', 'table_scroll_2x2', 'oval_table_top_8x4', 'console_top_8x2', 'console_apron_8x1', 'piano_body_8x4', 'piano_keyboard_6x1', 'piano_lid_8x2', 'nesting_table_top_4x3', 'nesting_table_top_3x2', 'nesting_table_top_2x2', 'nesting_table_leg_1x1', 'bar_cart_shelf_4x2', 'bar_cart_rail_4x1', 'bar_cart_post_1x1', 'bar_cart_wheel_1x1', 'media_wall_panel_12x8', 'media_wall_shelf_10x2', 'media_wall_trim_12x1', 'bench_arm_1x3', 'window_seat_base_8x3', 'window_seat_arm_1x3', 'piano_stool_post_1x1'].includes(brick.partId));
        const metal = owner?.kind === 'chandelier' && (part.id.includes('chain') || part.id.includes('arm') || part.id.includes('canopy'));
        const roughness = mirror ? 0.08 : glass ? 0.12 : metal ? 0.2 : part.shape === 'oval' ? 0.68 : textured ? 0.72 : 0.36;
        const brickMaterial = this.material(brick.color, roughness, textured ? { accent: resolveColor(String(style.pattern || style.accent || '#c9a16d')), motif: resolveColor(String(style.motif || '#eadfce')), kind: owner?.kind === 'rug' ? 'rug' : 'textile' }
            : wood ? { accent: resolveColor(String(style.woodGrain || '#9b6544')), motif: resolveColor(String(style.woodHighlight || '#d4a06b')), kind: 'wood' } : undefined, mirror ? { metalness: 0.38, transmission: 0.05, opacity: 0.92 } : glass ? { metalness: 0.08, transmission: 0.22, opacity: 0.7 } : metal ? { metalness: 0.72 } : undefined);
        if (part.shape === 'oval')
            brickMaterial.clearcoat = 0.04;
        const mesh = new THREE.Mesh(this.partGeometry(part), brickMaterial);
        mesh.position.set(...brick.position);
        mesh.rotation.y = THREE.MathUtils.degToRad(brick.rotation);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.elementId = brick.elementId;
        group.add(mesh);
        this.addStuds(part, brick, group);
    }
    load(scene, fit = 'room') {
        this.currentScene = scene;
        this.clear();
        this.addRoom(scene);
        for (const element of scene.elements) {
            const group = new THREE.Group();
            group.name = element.name;
            group.userData.elementId = element.id;
            this.addContactShadow(scene, element, group);
            for (const brick of scene.bricks.filter((candidate) => candidate.elementId === element.id))
                this.addBrick(scene, brick, group);
            this.root.add(group);
            this.elementGroups.set(element.id, group);
        }
        this.refreshSelection();
        this.fitCamera(scene, fit);
        this.updateCamera();
    }
    fitCamera(scene, fit) {
        if (fit === 'content' && scene.bricks.length) {
            const boxes = scene.bricks.map(brickBounds);
            const minX = Math.min(...boxes.map((box) => box.minX));
            const maxX = Math.max(...boxes.map((box) => box.maxX));
            const minY = Math.min(0, ...boxes.map((box) => box.minY));
            const maxY = Math.max(...boxes.map((box) => box.maxY));
            const minZ = Math.min(...boxes.map((box) => box.minZ));
            const maxZ = Math.max(...boxes.map((box) => box.maxZ));
            const width = maxX - minX + 6;
            const depth = maxZ - minZ + 6;
            const height = maxY - minY + 5;
            this.orbit.radius = Math.max(18, Math.hypot(width, depth, height) * 1.18);
            this.target.set((minX + maxX) / 2, Math.max(2.5, Math.min(maxY * 0.38, 6)), (minZ + maxZ) / 2);
            return;
        }
        const { width, depth, height } = scene.room;
        const diagonal = Math.hypot(width, depth, height);
        this.orbit.radius = Math.max(30, diagonal * 1.12);
        this.target.set(0, Math.max(2.5, Math.min(height * 0.32, 5.5)), 0);
    }
    setCamera(camera) {
        if (camera === 'top') {
            this.orbit.theta = 0;
            this.orbit.phi = 0.16;
        }
        else if (camera === 'front') {
            this.orbit.theta = Math.PI / 2;
            this.orbit.phi = Math.PI * 0.38;
        }
        else {
            this.orbit.theta = Math.PI * 0.28;
            this.orbit.phi = Math.PI * 0.34;
        }
        this.updateCamera();
    }
    setView(options) {
        if (options.theta !== undefined)
            this.orbit.theta = options.theta;
        if (options.phi !== undefined)
            this.orbit.phi = Math.max(0.05, Math.min(Math.PI * 0.49, options.phi));
        if (options.radius !== undefined)
            this.orbit.radius = Math.max(12, Math.min(120, options.radius));
        if (options.target)
            this.target.set(...options.target);
        this.updateCamera();
    }
    getView() {
        return {
            theta: this.orbit.theta,
            phi: this.orbit.phi,
            radius: this.orbit.radius,
            target: [this.target.x, this.target.y, this.target.z],
        };
    }
    animate = () => {
        requestAnimationFrame(this.animate);
        this.renderer.render(this.scene, this.camera);
    };
}
async function start() {
    const canvas = document.querySelector('#webgl');
    if (!canvas)
        return;
    const app = new LivingRoomWebgl(canvas);
    const query = new URLSearchParams(window.location.search);
    const cameraParam = query.get('camera');
    const camera = cameraParam === 'isometric' || cameraParam === 'top' || cameraParam === 'front' ? cameraParam : null;
    const fitParam = query.get('fit');
    const fit = fitParam === 'room' || fitParam === 'content' ? fitParam : null;
    const load = async () => {
        const response = await fetch('/api/scene/raw');
        const data = await response.json();
        app.load(data.scene, fit || 'room');
        if (camera)
            app.setCamera(camera);
        const numberParam = (name) => {
            const raw = query.get(name);
            if (raw === null || raw.trim() === '')
                return undefined;
            const value = Number(raw);
            return Number.isFinite(value) ? value : undefined;
        };
        const targetParam = query.get('target')?.split(',').map(Number);
        const savedCamera = data.scene.metadata.camera;
        app.setView({
            theta: numberParam('theta') ?? (camera ? undefined : savedCamera?.theta),
            phi: numberParam('phi') ?? (camera ? undefined : savedCamera?.phi),
            radius: numberParam('radius') ?? (camera ? undefined : savedCamera?.radius),
            target: targetParam && targetParam.length === 3 && targetParam.every(Number.isFinite)
                ? targetParam
                : (camera ? undefined : savedCamera?.target),
        });
        window.dispatchEvent(new Event('bricklivingroom-webgl-ready'));
    };
    await load();
    window.addEventListener('bricklivingroom-reload', () => { void load(); });
    window.brickWebgl = app;
}
void start();
