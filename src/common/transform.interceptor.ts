import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

/** Envuelve toda respuesta como { success, data } (misma convención que a2g-api). */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<{ success: true; data: unknown }> {
    return next.handle().pipe(map((data) => ({ success: true as const, data })));
  }
}
