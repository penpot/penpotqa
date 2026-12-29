"""Builds small `.penpot` files (2.21 export layout) to validate an issue.

    import sys; sys.path.insert(0, '.claude/skills/validate-issue/scripts')
    from penpot_file import PenpotFile

    f = PenpotFile('#13911 - Flip variants', page='#13911')
    ...
    f.write('<folder>/13911.penpot')

Coordinates are absolute (page), as Penpot stores them. Not covered: texts,
tokens, shared libraries, images. See ../references/test-file.md.
"""

import copy
import json
import uuid
import zipfile

ROOT = '00000000-0000-0000-0000-000000000000'
# Only what every file needs: declaring more can stop the file from opening
FEATURES = [
    'fdata/path-data',
    'design-tokens/v1',
    'variants/v1',
    'layout/grid',
    'components/v2',
    'fdata/shape-data-type',
]


def new_id():
    return str(uuid.uuid4())


def solid(color, opacity=1):
    return [{'fillColor': color, 'fillOpacity': opacity}]


def border(color='#000000', width=2):
    return [
        {
            'strokeStyle': 'solid',
            'strokeColor': color,
            'strokeOpacity': 1,
            'strokeAlignment': 'inner',
            'strokeWidth': width,
        }
    ]


class PenpotFile:
    def __init__(self, name, page='Page 1'):
        self.name = name
        self.page = page
        self.id = new_id()
        self.page_id = new_id()
        self.shapes = {}
        self.components = {}
        self._add('frame', 'Root Frame', None, 0, 0, 0.01, 0.01, '#FFFFFF', id=ROOT)

    def _add(self, kind, name, parent, x, y, width, height, fill, **attrs):
        parent = parent or ROOT
        shape = {
            'id': new_id(),
            'type': kind,
            'name': name,
            'parentId': parent,
            'frameId': parent,
            'proportion': 1,
            'fills': solid(fill) if fill else [],
            **attrs,
        }
        if kind != 'path':
            shape.update(x=x, y=y, width=width, height=height)
        if kind == 'frame':
            shape.setdefault('shapes', [])
        self.shapes[shape['id']] = shape
        if shape['id'] != ROOT:
            self.shapes[parent]['shapes'].append(shape['id'])
        return shape['id']

    def board(self, name, x, y, width, height, parent=None, fill='#FFFFFF', **attrs):
        return self._add('frame', name, parent, x, y, width, height, fill, **attrs)

    def rect(self, name, x, y, width, height, parent=None, fill='#B1B2B5', **attrs):
        return self._add('rect', name, parent, x, y, width, height, fill, **attrs)

    def path(self, name, points, parent=None, fill='#B1B2B5', **attrs):
        """Closed path through absolute points: [(x, y), ...]."""
        xs, ys = [p[0] for p in points], [p[1] for p in points]
        x1, y1, x2, y2 = min(xs), min(ys), max(xs), max(ys)
        content = 'M' + 'L'.join(f'{float(x)},{float(y)}' for x, y in points) + 'Z'
        box = dict(x=x1, y=y1, width=x2 - x1, height=y2 - y1, x1=x1, y1=y1, x2=x2, y2=y2)
        return self._add(
            'path', name, parent, 0, 0, 0, 0, fill, content=content, selrect=box, **attrs
        )

    def component(self, board, name=None):
        """Turns a board into a main component."""
        shape = self.shapes[board]
        component = {
            'id': new_id(),
            'name': name or shape['name'],
            'path': '',
            'mainInstanceId': board,
            'mainInstancePage': self.page_id,
            'modifiedAt': '2026-01-01T00:00:00.000Z',
        }
        self.components[component['id']] = component
        shape.update(
            componentId=component['id'],
            componentFile=self.id,
            componentRoot=True,
            mainInstance=True,
        )
        return component['id']

    def variants(self, name, prop, mains, gap=20, padding=30):
        """Groups boards into a component with variants: {'Plain': board, ...}.

        Place the boards in a row, `gap` apart; the set is drawn around them.
        """
        boards = [self.shapes[board] for board in mains.values()]
        x, y = boards[0]['x'] - padding, boards[0]['y'] - padding
        width = sum(b['width'] for b in boards) + gap * (len(boards) - 1) + 2 * padding
        height = max(b['height'] for b in boards) + 2 * padding
        group = self.board(
            name, x, y, width, height, fill=None, isVariantContainer=True, showContent=True,
            layout='flex', layoutFlexDir='row', layoutGapType='multiple',
            layoutGap={'rowGap': 0, 'columnGap': gap}, layoutPaddingType='simple',
            layoutPadding={f'p{i}': padding for i in range(1, 5)}, layoutWrapType='nowrap',
            layoutAlignItems='start', layoutJustifyContent='start',
            layoutAlignContent='stretch', layoutItemHSizing='auto',
            layoutItemVSizing='auto', r1=20, r2=20, r3=20, r4=20,
            strokes=border('#bb97d8'),
        )  # fmt: skip
        for value, board in mains.items():
            shape = self.shapes[board]
            component = self.components[self.component(board, name)]
            component.update(
                variantId=group, variantProperties=[{'name': prop, 'value': value}]
            )
            self.shapes[shape['parentId']]['shapes'].remove(board)
            shape.update(
                name=name, variantId=group, variantName=value, parentId=group, frameId=group
            )
            # a flex row lists its layers from last to first
            self.shapes[group]['shapes'].insert(0, board)
        return group

    def copy(self, main, x, y, parent=None):
        """Adds an unchanged copy of a main. Returns {layer name: id}, '' is the root."""
        source = self.shapes[main]
        dx, dy = x - source['x'], y - source['y']
        ids = {}

        def clone(shape_id, parent_id, frame_id):
            shape = copy.deepcopy(self.shapes[shape_id])
            for key in ('mainInstance', 'variantId', 'variantName'):
                shape.pop(key, None)
            shape.update(id=new_id(), shapeRef=shape_id, parentId=parent_id, frameId=frame_id)
            self._move(shape, dx, dy)
            self.shapes[shape['id']] = shape
            ids['' if shape_id == main else shape['name']] = shape['id']
            if 'shapes' in shape:
                shape['shapes'] = [
                    clone(child, shape['id'], shape['id']) for child in shape['shapes']
                ]
            return shape['id']

        parent = parent or ROOT
        self.shapes[parent]['shapes'].append(clone(main, parent, parent))
        return ids

    def override_fill(self, shape, color):
        """Changes the fill of a layer in a copy, marked as an override."""
        self.shapes[shape].update(fills=solid(color))
        self.shapes[shape].setdefault('touched', []).append('fill-group')

    @staticmethod
    def _move(shape, dx, dy):
        if shape['type'] == 'path':
            points = [p.split(',') for p in shape['content'].strip('MZ').split('L')]
            shape['content'] = (
                'M' + 'L'.join(f'{float(x) + dx},{float(y) + dy}' for x, y in points) + 'Z'
            )
            box = shape['selrect']
            for key in ('x', 'x1', 'x2'):
                box[key] += dx
            for key in ('y', 'y1', 'y2'):
                box[key] += dy
        else:
            shape['x'] += dx
            shape['y'] += dy

    def write(self, path):
        base = f'files/{self.id}'
        page = f'{base}/pages/{self.page_id}'
        manifest = {
            'type': 'penpot/export-files',
            'version': 2,
            'generatedBy': 'penpotqa/validate-issue',
            'referer': 'penpot',
            'files': [
                {
                    'id': self.id,
                    'name': self.name,
                    'features': [*FEATURES, 'binfile/compact-v1'],
                }
            ],
            'relations': [],
        }
        data = {
            'id': self.id,
            'name': self.name,
            'features': FEATURES,
            'version': 67,
            'revn': 0,
            'vern': 0,
            'isShared': False,
            'hasMediaTrimmed': False,
            'options': {'componentsV2': True, 'baseFontSize': '16px'},
        }

        def lines(items):
            return ''.join(json.dumps([key, value]) + '\n' for key, value in items.items())

        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr('manifest.json', json.dumps(manifest))
            z.writestr(f'{base}.json', json.dumps(data))
            if self.components:
                z.writestr(f'{base}/components.json', json.dumps({'chunks': 1}))
                z.writestr(f'{base}/components/chunks/0.json', lines(self.components))
            z.writestr(
                f'{page}.json',
                json.dumps({'id': self.page_id, 'name': self.page, 'index': 0, 'chunks': 1}),
            )
            z.writestr(f'{page}/chunks/0.json', lines(self.shapes))
        return path
