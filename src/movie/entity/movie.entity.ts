import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BaseTable } from '../../common/entity/base-table.entity';
import { MovieDetail } from './movie-detail.entity';
import { Director } from 'src/director/entity/director.entity';
import { Genre } from 'src/genre/entities/genre.entity';

/// ManyToOne Drirector -> 감독은 여러개의 영화를 만들 수 있음
/// OneToOne MovieDetail -> 영화는 하나의 상세 내용을 갖을 수 있음
/// ManyToMany Genre -> 영화는 여러개의 장르를 갖을 수 있고 장르는 여러개의 영화에 속할 수 있음.

@Entity() // 무조건 생성해야지 테이블 생김
export class Movie extends BaseTable {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    unique: true,
  })
  title: string;

  @ManyToMany(() => Genre, (genre) => genre.movies)
  @JoinTable() //manytomany는 중간 테이블 필요 (이 코드로 소유하고 있다고 알려줌)
  genres: Genre[];

  @OneToOne(() => MovieDetail, (movieDetail) => movieDetail.id, {
    cascade: true, // movieDetail를 만들때, movieDetail id도 함께 만들어라
    nullable: false, // 절대 null값이 들어갈 수 없음
  })
  @JoinColumn() //one-to-one은 소유를 표현해야해서 JOINCOLUMN추가해야함
  detail: MovieDetail;

  @ManyToOne(() => Director, (director) => director.id, {
    cascade: true,
    nullable: false, // 절대 null값이 들어갈 수 없음
  })
  // cascade를 하면 생성시 director id저장이 같이 진행됨
  director: Director;
}
