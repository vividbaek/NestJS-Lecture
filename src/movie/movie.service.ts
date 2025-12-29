/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-misused-promises */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Director } from 'src/director/entity/director.entity';
import { DataSource, In, Like } from 'typeorm';
import { Repository } from 'typeorm/repository/Repository';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { MovieDetail } from './entity/movie-detail.entity';
import { Movie } from './entity/movie.entity';
import { Genre } from 'src/genre/entities/genre.entity';

@Injectable()
//*
// 제일중요. service에서 Injectable하고 module에서 providers하기 때문에 가능한거!
// 즉 module이 controller을 불러와서 사용하려고 하는데 controller에 service가 있어서 그 service도 가져와서 진행하는거
// 의문 providers에 왜 service가 들어가는지, 모든 서비스는 provider,
// provider는 서비스가 아님. 나중에 providers에 repository, service, guard등 여러개 들어감감
//  */
export class MovieService {
  private movies: Movie[] = [];
  private idCounter = 3;

  constructor(
    @InjectRepository(Movie)
    private readonly movieRepository: Repository<Movie>,
    @InjectRepository(MovieDetail)
    private readonly movieDetailRepository: Repository<MovieDetail>,
    @InjectRepository(Director)
    private readonly directorRpository: Repository<Director>,
    @InjectRepository(Genre)
    private readonly genreRpository: Repository<Genre>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(title?: string) {
    const qb = this.movieRepository
      .createQueryBuilder('movie')
      .leftJoinAndSelect('movie.director', 'director')
      .leftJoinAndSelect('movie.genres', 'genres');

    if (title) {
      qb.where('movie.title LIKE :title', { title: `%${title}%` });
    }

    return await qb.getManyAndCount();
    // TODO 나중에 타이틀 필터 기능 추가하기
    // if (!title) {
    //   return [
    //     await this.movieRepository.find({
    //       relations: ['director', 'genres'],
    //     }),
    //     await this.movieRepository.count(),
    //   ]; //await 안 붙이면 {}로 나옴. Promise가 resolve되기 전에서 반환해서
    // }
    // return this.movieRepository.findAndCount({
    //   where: {
    //     title: Like(`%${title}%`), //%가 앞뒤에 있는 것이 크게 다름
    //   },
    //   relations: ['director', 'genres'],
    // });
  }

  async findOne(id: number) {
    const movie = this.movieRepository
      .createQueryBuilder('movie')
      .leftJoinAndSelect('movie.director', 'director')
      .leftJoinAndSelect('movie.genres', 'genres')
      .leftJoinAndSelect('movie.detail', 'detail')
      .where('movie.id = :id', { id: 1 })
      .getOne();

    // const movie = await this.movieRepository.findOne({
    //   where: {
    //     id,
    //   },
    //   relations: ['detail', 'director', 'genres'], //이렇게하면 데이터 가져옴
    // });
    // // const movie = this.movies.find((m) => m.id === +id); // +는 문자열을 숫자로 반환. (==는 느슨한 비교, ===는 엄격한(타입)비교)
    if (!movie) {
      throw new NotFoundException('존재하지 않는 ID 값의 영화입니다.'); //서버 에러보다는 프론트 데이터가 잘못들어와서 없는거니까 notfound error처리
    }
    return movie;
  }

  async create(createMovieDto: CreateMovieDto) {
    const qr = this.dataSource.createQueryRunner(); //queryRunner
    await qr.connect();
    await qr.startTransaction(); // ''입력하면 값들 나오지만 입력안하면 기본
    // 트랜잭션은 무조건 try catch 구문
    try {
      // qr.manager를 통해서 실행, 어떤 테이블인지 모르니 넣어주기
      const director = await qr.manager.findOne(Director, {
        where: {
          id: createMovieDto.directorId,
        },
      });
      if (!director) {
        throw new NotFoundException('존재하지 않는 ID의 감독입니다.');
      }

      const genres = await qr.manager.find(Genre, {
        // 리스트이니 find로
        where: {
          id: In(createMovieDto.genreIds), // 리스트이니 In으로 여러개 불러오기
        },
      });
      // 입력한 장르 개수랑 찾은 장르 개수 비교
      if (genres.length !== createMovieDto.genreIds.length) {
        throw new NotFoundException(`존재하지 않는 장르가 있습니다! 존재하는 ids ->
          ${genres.map((genre) => genre.id).join(',')}`);
      }

      const movieDetail = await qr.manager
        .createQueryBuilder()
        .insert()
        .into(MovieDetail) // 여기서는 qr.manager이지만 데이터베이스 설정해서 find처럼 넣을 필요없음
        .values({
          detail: createMovieDto.detail,
        })
        .execute();

      const movieDetailId = movieDetail.identifiers[0].id; //value는 여러개 들어갈 수 있어서 [0]설정

      const movie = await qr.manager
        .createQueryBuilder()
        .insert()
        .into(Movie)
        .values({
          title: createMovieDto.title,
          detail: {
            id: movieDetailId,
          },
          director,
        })
        .execute();

      const movieId = movie.identifiers[0].id;

      await qr.manager
        .createQueryBuilder()
        .relation(Movie, 'genres') // movie entity의 genres 필드(manytomany관계) 다룸룸
        .of(movieId) // 어떤 movie의 id를 다루는지 지정정
        .add(genres.map((genre) => genre.id)); // 테이블에 레코드 추가
      // const movie = await this.movieRepository.save({
      //   title: createMovieDto.title,
      //   detail: {
      //     detail: createMovieDto.detail,
      //   },
      //   director: director,
      //   genres,
      // });
      await qr.commitTransaction(); // 문제없으면 데이터 커밋
      return await this.movieRepository.findOne({
        where: {
          id: movieId,
        },
        relations: ['detail', 'director', 'genres'],
      });
    } catch (e) {
      await qr.rollbackTransaction(); // 문제 있으면 롤백
      throw e;
    } finally {
      await qr.release(); // 성공하든 실패하든 트랙잭션 되돌려주기
    }
  }

  async update(id: number, updateMovieDto: UpdateMovieDto) {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      const movie = await qr.manager.findOne(Movie, {
        where: {
          id,
        },
        relations: ['detail', 'genres'],
      });
      if (!movie) {
        throw new NotFoundException('존재하지 않는 ID의 영화입니다.');
      }

      const { detail, directorId, genreIds, ...movieRest } = updateMovieDto;

      let newDirector;

      if (directorId) {
        const director = await qr.manager.findOne(Director, {
          where: {
            id: directorId,
          },
        });

        if (!director) {
          throw new NotFoundException('존재하지 않는 ID의 감독입니다.');
        }
        newDirector = director;
      }

      let newGenres;

      if (genreIds) {
        const genres = await qr.manager.find(Genre, {
          where: {
            id: In(genreIds),
          },
        });
        if (genres.length !== updateMovieDto.genreIds.length) {
          throw new NotFoundException(
            `존재하지 않는 장르가 있습니다. ids: ${genres.map((genre) => genre.id).join('.')}`,
          );
        }
        newGenres = genres;
      }
      /**
       * { 이렇게 괄호로 감싸서 들어가는 것이 아님
       * ...movieRest,
       * {director:director}
       * }
       *
       * { 이렇게 값이 들어감
       * ...movieRest,
       * director: director
       * }
       *
       */
      const movieUpdateFields = {
        ...movieRest,
        // 조건부 스프레드 (newDirector가 있으면 director값 할당)
        ...(newDirector && { director: newDirector }),
      };
      await qr.manager
        .createQueryBuilder()
        .update(Movie)
        .set(movieUpdateFields)
        .where('id = :id', { id })
        .execute();
      // await this.movieRepository.update({ id }, movieUpdateFields);

      if (detail) {
        await qr.manager
          .createQueryBuilder()
          .update(MovieDetail)
          .set({
            detail, // set은 중괄호 들어가야함.
          })
          .where('id = :id', { id: movie.detail.id })
          .execute();
        // await this.movieDetailRepository.update(
        //   {
        //     id: movie.detail.id,
        //   },
        //   {
        //     detail,
        //   },
        // );
      }
      if (newGenres) {
        await qr.manager
          .createQueryBuilder()
          .relation(Movie, 'genres')
          .of(id)
          .addAndRemove(
            newGenres.map((genre) => genre.id),
            movie.genres.map((genre) => genre.id),
          ); // 첫번째 파라미터는 추가할 필드, 두번째 파라미터는 삭제할 필드
      }

      // const newMovie = await this.movieRepository.findOne({
      //   where: {
      //     id,
      //   },
      //   relations: ['detail', 'director', 'genres'],
      // });

      // if (!newMovie) {
      //   throw new NotFoundException('영화를 찾을 수 없습니다.');
      // }

      // if (newGenres) {
      //   newMovie.genres = newGenres;
      //   await this.movieRepository.save(newMovie);
      // }
      // 부분 데이터로 엔티티를 로드할 때 (DB에서 해당 엔티티를 찾아서 완전한 엔티티로 변경)
      // return this.movieRepository.preload(newMovie);
      await qr.commitTransaction();

      return this.movieRepository.findOne({
        where: {
          id,
        },
        relations: ['detail', 'director', 'genres'],
      });
    } catch (e) {
      await qr.rollbackTransaction();
      throw e;
    } finally {
      await qr.release();
    }
  }

  async remove(id: number) {
    const movie = await this.movieRepository.findOne({
      where: { id },
      relations: ['detail'],
    });
    if (!movie) {
      // index의 경우 찾지 못하면 -1 반환
      throw new NotFoundException('존재하지 않는 ID의 영화입니다.');
    }
    // await this.movieRepository.delete(id);
    await this.movieRepository
      .createQueryBuilder()
      .delete()
      .where('id = :id', { id })
      .execute();
    await this.movieDetailRepository.delete(movie.detail.id);
    // this.movies.splice(movieIndex, 1); // splice하고 1개만 잘라냄 /// splice(시작 인덱스, 삭제할 요소 개수, (선택) 추가할 요소들)

    return id;
  }
}
