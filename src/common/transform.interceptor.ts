import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/** Envuelve toda respuesta como { success, data } (misma convención que a2g-api). */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    // Las descargas de archivos pasan tal cual.
    return next.handle().pipe(map((data) => (data instanceof StreamableFile ? data : { success: true as const, data })));
  }
}
