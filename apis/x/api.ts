import client from "fastify";
import jwt from "@fastify/jwt";
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import scalar from '@scalar/fastify-api-reference';
import { PassThrough } from "node:stream";
import { name, version, port } from "./package.json" with {type: "json"};
import { once } from "node:events";

import { resolve } from 'node:path'

import { x } from "@sidelines/shared/mysql";

const api = client({ logger: true });
await api.register(jwt, { secret: `@$#F#$svd` })

await api.register(swagger, {

  openapi: {
    info: {
      title: name,
      version: version,
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
});

await api.register(scalar, {
  routePrefix: '/scalar',
  configuration: {
    showDeveloperTools: 'never',
    proxyUrl: ''
  },
});

await api.register(swaggerUi, {
  routePrefix: '/docs',
  // baseDir: resolve('static'),

  // logo: {
  //   type: 'image/svg+xml',
  //   content: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')
  // }

});


api.get('/raw', { schema: { hide: true } }, async () => {
  return api.swagger();
});



api.post(`/login`, { schema: { body: { type: `object`, properties: { user: { type: "string" } } } } }, async (req, rep) => ({
  token: await rep.jwtSign({
    user: req.user
  })
}));
const wait = (time = 500): Promise<void> => new Promise(res => setTimeout(() => {
  res()
}, time));

const chunks = [
  '["ec2","active"]\n',
  '["r53","inactive"]\n',
  '["cf","retry"]\n',
];

api.get('/stream1', async (req, rep) => {
  const stream = new PassThrough();
  const ac = new AbortController();
  const onClose = () => {
    ac.abort();
    if (!stream.writableEnded) stream.destroy();
  };
  req.raw.once('close', onClose);

  rep.type('application/x-ndjson').send(stream);

  try {
    for (const chunk of chunks) {
      await wait()
      if (ac.signal.aborted || stream.writableEnded) return;
      if (!stream.write(chunk)) {
        await once(stream, 'drain', { signal: ac.signal });
      }
    }
    stream.end();
  } catch (err) {
    if (!ac.signal.aborted && !stream.destroyed) {
      stream.destroy(err as Error);
    }
  } finally {
    req.raw.off('close', onClose);
  }
});

api.get('/stream2', async (req, rep) => {
  const res = rep.raw;
  const ac = new AbortController();
  const onClose = () => ac.abort();
  req.raw.once('close', onClose);

  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
  });

  try {
    for (const chunk of chunks) {
      await wait()
      if (ac.signal.aborted || res.writableEnded) return;
      if (!res.write(chunk)) {
        await once(res, 'drain', { signal: ac.signal });
      }
    }
    if (!res.writableEnded) res.end();
  } catch (err) {
    if (!res.destroyed) res.destroy(err as Error);
  } finally {
    req.raw.off('close', onClose);
  }
});

api.get('/memory', async () => {
  const memory = process.memoryUsage()

  return Object.fromEntries(
    Object.entries(memory).map(([key, bytes]) => [
      key,
      +(bytes / 1024 / 1024).toFixed(2)
    ])
  )
})


api.listen({ port, host: `0.0.0.0` });